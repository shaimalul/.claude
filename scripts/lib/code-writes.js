/**
 * Paths that code run by an interpreter (`node -e`, `python3 -c`, a heredoc) may
 * write. Code that neither writes a file nor runs another program only reads, so
 * it writes nothing. Code that does may write any quoted path it names, anywhere
 * under its working folder, and under `~/.claude` when it names that folder.
 */

const os = require('os');
const path = require('path');
const { getConfigDir } = require('./paths');

const INTERPRETER = /(?:^|[\s;&|(])(?:python3?|node|perl|ruby)(?:\s+-\S*)*\s+(?:-[ce]\b|-\s*<<|<<)/;
// A write call or a write-mode open. Starting a program alone is not a write: `execSync('git status')` reads
const CODE_WRITES =
  /\b(?:write\w*|append\w*|rename\w*|unlink\w*|rm(?:Sync|dir\w*|tree)?|mkdir\w*|makedirs|copy\w*|cp(?:Sync)?|truncate\w*|symlink\w*|chmod\w*|remove|move|dump)\s*\(|\bopen\s*\([^,)]*,\s*(?:mode\s*=\s*)?['"][^'"]*[wax+]|\bopen\s*\([^)]*['"]\s*>|\bshutil\.|\bos\.(?:remove|replace|rename|makedirs|mkdir|unlink|rmdir)\b/;
// `~/.claude/<sub>` or `$HOME/.claude/<sub>` named in code: the sub-path, or the root when none follows
const CONFIG_MENTION = /(?:~|\$HOME|\$\{HOME\})\/\.claude((?:\/[\w.@-]+)*)/g;
// The folder built from pieces: `homedir() + '/.claude/...'`, `joinpath('.claude', ...)`; a sub-path in the same literal names what is written
const CONFIG_PIECE = /['"`]\/?\.claude\b((?:\/[\w.@-]+)*)/g;
// `node ~/.claude/<script>.js` on its own command runs that script; the mention says nothing about what the code writes
const CONFIG_SCRIPT_RUN = /(^|[;&|\n({]\s*)node\s+(?:~|\$HOME|\$\{HOME\})\/\.claude\/[\w./-]+\.[cm]?js\b/g;
// A path after `from`, `import(`, or `require(` is read
const QUOTED_PATH = /(?<!\bfrom\s*|\b(?:import|require)\(\s*)["']((?:~|\$HOME|\.{0,2}\/|[\w.-]+\/)[^"'\s]*|[\w.-]+\.(?:md|json|[cm]?[jt]sx?|s?css|html|py|sh|tf|ya?ml))["']/g;

/** Whether a piece of a command starts an interpreter on inline code */
const startsCode = text => INTERPRETER.test(text);

/** Paths interpreter code in `text` may write, resolved against `base` */
function codeWrittenPaths(text, base, expandHome) {
  if (!INTERPRETER.test(text) || !CODE_WRITES.test(text)) return [];
  const written = [...text.matchAll(QUOTED_PATH)].map(([, target]) => path.resolve(base, expandHome(target)));
  // Code can build a path from pieces the guard cannot read, so it may write anywhere under its working folder.
  // The config root itself is left out: running in it says nothing about which managed file is touched
  if (path.resolve(base) !== path.resolve(getConfigDir())) written.push(base);
  // In the config root, any quoted word may be the folder the code walks (`Path('skills').glob(...)`)
  else for (const [, word] of text.matchAll(/["']([\w.-]+)["']/g)) written.push(path.resolve(base, word));
  for (const [, sub] of text.replace(CONFIG_SCRIPT_RUN, '$1').matchAll(CONFIG_MENTION)) written.push(path.join(os.homedir(), '.claude', sub || ''));
  for (const [, sub] of text.matchAll(CONFIG_PIECE)) written.push(path.join(os.homedir(), '.claude', sub || ''));
  return written;
}

module.exports = { codeWrittenPaths, startsCode };
