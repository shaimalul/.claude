/**
 * Extracts what a PreToolUse payload is about to touch.
 *
 * Hosts share the `{tool_name, tool_input}` envelope but name the inner
 * arguments differently, and a batch edit tool carries
 * many paths in one call. Reading every known key keeps a single guard
 * correct on both hosts without branching on the tool name.
 */

const PATH_KEYS = ['file_path', 'filePath', 'path', 'notebook_path', 'notebookPath', 'dirPath'];

/**
 * Tools that only observe. A guard that judged path
 * arguments alone would refuse to read a file, and Claude resolves
 * a skill by reading its SKILL.md.
 */
const READ_ONLY_TOOLS = new Set([
  'read',
  'read_file',
  'notebookread',
  'read_notebook_cell_output',
  'glob',
  'grep',
  'search',
  'file_search',
  'grep_search',
  'semantic_search',
  'list_dir',
  'view_image',
  'get_errors',
]);

/** Tools that change a file, under either host's naming */
const WRITE_TOOLS = new Set([
  'write',
  'edit',
  'multiedit',
  'notebookedit',
  'create',
  'create_file',
  'create_directory',
  'replace_string_in_file',
  'multi_replace_string_in_file',
  'insert_edit_into_file',
  'edit_notebook_file',
  'apply_patch',
  'str_replace',
  'str_replace_editor',
]);

/** Arguments that carry replacement text, whatever the host calls them */
const MUTATION_KEYS = [
  'content',
  'contents',
  'file_text',
  'insert_text',
  'new_string',
  'newString',
  'old_string',
  'oldString',
  'new_str',
  'old_str',
  'new_source',
  'newCode',
  'edits',
];

const argsOf = payload => payload?.tool_input || payload?.toolArgs || {};

const stringsAt = source =>
  PATH_KEYS.map(key => source?.[key]).filter(value => typeof value === 'string' && value);

const carriesEdit = source => MUTATION_KEYS.some(key => source?.[key] != null);

// `*** Add File: path`, `*** Update File: path`, `*** Delete File: path`, `*** Move to: path`
const PATCH_FILE = /^\*\*\* (?:(?:Add|Update|Delete) File|Move to): (.+)$/gm;
const patchPaths = text => (typeof text === 'string' ? [...text.matchAll(PATCH_FILE)].map(([, target]) => target.trim()) : []);

/** Session, transcript, and working folder of a payload, in the snake_case or camelCase the host sent */
const sessionIdOf = payload => payload?.session_id ?? payload?.sessionId ?? '';
const transcriptPathOf = payload => payload?.transcript_path ?? payload?.transcriptPath ?? '';
const cwdOf = payload => (typeof payload?.cwd === 'string' ? payload.cwd : process.cwd());

/** The tool a payload is about to run, or '' when the host named none */
function toolNameOf(payload) {
  const name = payload?.tool_name ?? payload?.toolName;
  return typeof name === 'string' ? name : '';
}

/**
 * Whether the payload would change a file. An unrecognised tool is judged by
 * its arguments rather than assumed either way, so a host that ships a new
 * read tool cannot be locked out and a new write tool cannot slip through.
 */
function isMutatingPayload(payload) {
  const name = toolNameOf(payload).toLowerCase();
  if (WRITE_TOOLS.has(name)) return true;
  if (READ_ONLY_TOOLS.has(name)) return false;

  const args = argsOf(payload);
  const batched = Array.isArray(args.replacements) ? args.replacements : [];
  return carriesEdit(args) || batched.length > 0;
}

/** The shell command a payload would run, or '' when it runs none */
function commandOf(payload) {
  const args = argsOf(payload);
  if (typeof args.command === 'string') return args.command;
  // Text typed into an already-open shell runs as a command too
  if (/^write_(?:bash|powershell)$/i.test(toolNameOf(payload)) && typeof args.input === 'string') return args.input;
  const task = args.task;
  if (typeof task?.command !== 'string') return '';
  const taskArgs = Array.isArray(task.args) ? task.args.filter(arg => typeof arg === 'string') : [];
  return [task.command, ...taskArgs].join(' ');
}

/** Every file path a payload would write, deduped. A patch (apply_patch) names its files inside its text */
function filePathsOf(payload) {
  const args = argsOf(payload);
  if (typeof args === 'string') return [...new Set(patchPaths(args))];
  const batched = Array.isArray(args.replacements) ? args.replacements.flatMap(stringsAt) : [];
  return [...new Set([...stringsAt(args), ...batched, ...patchPaths(args.input), ...patchPaths(args.patch)])];
}

module.exports = {
  PATH_KEYS,
  argsOf,
  sessionIdOf,
  transcriptPathOf,
  cwdOf,
  READ_ONLY_TOOLS,
  WRITE_TOOLS,
  toolNameOf,
  isMutatingPayload,
  commandOf,
  filePathsOf,
};
