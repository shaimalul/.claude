/**
 * Which `gh` commands write to GitHub. A guard judges the shell text from
 * `shell-text.js` (simple commands joined by ` ; `) and the raw command.
 */

const GH_NOUNS = 'pr|issue|release|repo|label|gist|secret|variable|workflow|run|cache|project|ruleset|ssh-key|gpg-key|codespace|extension|auth';
const GH_READ_VERBS = 'list|ls|view|status|diff|checks|download|browse|watch|clone|search|checkout|get|set-default|item-list|field-list|token';
// A flag that takes a value (-R/--repo) always eats it, so the value is never read as the verb
const GH_FLAGS = String.raw`(?:(?:-R|--repo|--hostname)\s+\S+\s+|-(?!R\s|-repo\s|-hostname\s)\S+\s+)*`;
const GH_WRITE = new RegExp(String.raw`\bgh\s+${GH_FLAGS}(?:${GH_NOUNS})\s+${GH_FLAGS}(?!(?:${GH_READ_VERBS})\b)[a-z]`);
const GH_API_FIELDS = /\bgh\s+api\b.*?(?:\s-[fF](?:\s|\S)|--(?:raw-)?field\b|--input\b|(?:-X|--method)[\s=]*[A-Za-z])/;

/** A graphql query the guard can read: written inline, not taken from a file, stdin, or a variable */
const isReadableQuery = command => !/(?:query=@|--input\b|query=["']?\$)/.test(command);

/** A `gh <noun> <verb>` that is not a read */
const isGhWrite = executable => GH_WRITE.test(executable);

/**
 * A gh api call that writes: fields, or a method other than GET. Each call is judged on
 * its own, so a read chained before a write never excuses the write. A graphql query
 * is a read only when the guard can read it inline and it holds no mutation.
 */
function isGhApiWrite(executable, command) {
  return executable.split(' ; ').some(call => {
    if (!/\bgh\s+api\b/.test(call) || !GH_API_FIELDS.test(call)) return false;
    if (/(?:-X|--method)[\s=]*GET\b/i.test(call)) return false;
    if (/\bgh\s+api\s+graphql\b/.test(call)) return !isReadableQuery(command) || /\bmutation\b/i.test(command);
    return true;
  });
}

// curl or wget sending a write to a shared API: a write method or a request body
const SHARED_API = /(?:api\.github\.com|\.atlassian\.net|\$\(gh auth token\))/;
const SENDS_WRITE = /(?:-X|--request)[\s=]*(?:POST|PUT|PATCH|DELETE)\b|\s(?:-d|--data(?:-\w+)?|--json|-F|--form|--upload-file|-T)(?:[\s=]|$)/i;

/** A curl or wget call that writes to GitHub or Atlassian */
const isApiCurlWrite = (executable, command) =>
  executable.split(' ; ').some(call => /\b(?:curl|wget)\b/.test(call) && SENDS_WRITE.test(call) && SHARED_API.test(command));

// Deletions GitHub cannot undo: a repo, a release with its tag, a ruleset, a secret, a variable, or any DELETE call
const GH_DELETE = new RegExp(String.raw`\bgh\s+${GH_FLAGS}(?:repo|release|ruleset|secret|variable)\s+${GH_FLAGS}delete\b`);

/** A gh command that permanently deletes something on GitHub */
const isGhDelete = executable =>
  GH_DELETE.test(executable) || executable.split(' ; ').some(call => /\bgh\s+api\b/.test(call) && /(?:-X|--method)[\s=]*DELETE\b/i.test(call));

// Merging is the user's call, like pushing: `gh pr merge`, or the REST merge endpoint
const GH_MERGE = new RegExp(String.raw`\bgh\s+${GH_FLAGS}pr\s+${GH_FLAGS}merge\b`);

/** A gh command that merges a pull request */
const isGhMerge = executable =>
  GH_MERGE.test(executable) || executable.split(' ; ').some(call => /\bgh\s+api\b/.test(call) && /\/pulls\/\d+\/merge\b/.test(call));

module.exports = { isGhWrite, isGhApiWrite, isApiCurlWrite, isGhDelete, isGhMerge };
