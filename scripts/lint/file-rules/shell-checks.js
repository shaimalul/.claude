/**
 * Bash rules from bash-patterns that read the code, not the text: [[ ]] tests,
 * errors on stderr, temp files cleaned up, function variables kept local, and
 * no emptiness test that set -u turns into a crash.
 */

const { problem } = require('./common');
const { codeLines } = require('./shell-code');

const SINGLE_BRACKET = /(?:^|[;&|({!]|\$\(|\b(?:if|elif|while|until|do|then|else)\b)\s*\[\s(?:[^\]]|\][^\s;)])*\s\](?=\s|;|\)|$)/;
const MESSAGE = /^\s*(?:echo|printf)\s+(?:-\w+\s+)*["']?(?:\S+\s)?(?:error|fatal|warning|warn)\s*[:!]/i;
const TO_STDERR = />&2|\/dev\/stderr/;
const SHELL_SET = new Set('HOME PATH PWD OLDPWD SHELL USER LOGNAME UID EUID PPID BASH BASH_SOURCE BASH_VERSION LINENO RANDOM SECONDS HOSTNAME OSTYPE IFS OPTIND OPTARG REPLY TERM'.split(' '));
const FUNCTION_START = /^(?:function\s+)?[\w-]+\s*\(\)\s*\{\s*$|^function\s+[\w-]+\s*\{\s*$/;

const at = (lines, test) => lines.flatMap((code, index) => (test(code, index) ? [index + 1] : []));

/** Names the script assigns, reads, loops over, or declares */
function assignedNames(text) {
  const names = new Set();
  for (const [, name] of text.matchAll(/(?:^|[\s;&|(])([A-Za-z_]\w*)\+?=/g)) names.add(name);
  for (const [statement] of text.matchAll(/\b(?:read|getopts|for|local|declare|export|readonly|typeset)\b[^\n;|&]*/g)) {
    for (const [, name] of statement.matchAll(/\b([A-Za-z_]\w*)\b/g)) names.add(name);
  }
  return names;
}

function unsetTestProblems(text) {
  if (!/^\s*set\s+-\w*u|nounset/m.test(text) || /^\s*(?:source|\.)\s+\S/m.test(text)) return [];
  const lines = codeLines(text, { keepDouble: true });
  const assigned = assignedNames(lines.join('\n'));
  return lines.flatMap((code, index) => [...code.matchAll(/-[nz]\s+"?\$(?:\{([A-Z_]\w*)\}|([A-Z_]\w*)\b(?!\[))/g)]
    .map(([, braced, bare]) => braced || bare)
    .filter(name => !SHELL_SET.has(name) && !assigned.has(name))
    .map(name => problem('sh/unset-test', index + 1, `set -u stops the script at $${name} before the test runs. Test "\${${name}:-}" instead.`)));
}

function tempFileProblems(text, lines) {
  const cleaned = /\btrap\b[^\n]*\bEXIT\b/.test(text);
  return lines.flatMap((code, index) => [...code.matchAll(/(\w+)=\$\(mktemp\b/g)]
    .filter(([, name]) => !cleaned && !/RUNNER_TEMP/.test(text.split('\n')[index]) && !new RegExp(`\\b(?:rm|mv)\\b[^\\n]*\\$\\{?${name}\\b`).test(text))
    .map(([, name]) => problem('sh/mktemp-cleanup', index + 1, `$${name} from mktemp is never removed. Add trap 'rm -rf "$${name}"' EXIT (or rm it on every return path in a function).`)));
}

/** Functions as { start, end } line indexes, for the one-line-header, closing-brace-at-column-0 style */
function functionRanges(lines) {
  const ranges = [];
  lines.forEach((code, index) => {
    const open = ranges.at(-1);
    if (open && open.end === undefined) {
      if (/^\}\s*$/.test(code)) open.end = index;
    } else if (FUNCTION_START.test(code)) ranges.push({ start: index });
  });
  return ranges.filter(range => range.end !== undefined);
}

/** Whether every line outside the functions only sets things up: a library whose globals its caller reads */
const isLibrary = (lines, ranges) => lines.every((code, index) =>
  ranges.some(({ start, end }) => index >= start && index <= end) || !code.trim() || /^\s*(?:#|set\s|source\s|\.\s|export\s|readonly\s|declare\s|[A-Za-z_]\w*=)/.test(code));

/** Lowercase variables a function assigns without local, and nothing outside the function names */
function localProblems(lines, raw) {
  const ranges = functionRanges(lines);
  if (isLibrary(lines, ranges)) return [];
  return ranges.flatMap(({ start, end }) => {
    const locals = new Set();
    const outside = [...raw.slice(0, start), ...raw.slice(end + 1)].join('\n');
    return lines.slice(start + 1, end).flatMap((code, offset) => {
      for (const [statement] of code.matchAll(/\b(?:local|declare|typeset|readonly)\s[^;&|]*/g)) for (const [, name] of statement.matchAll(/\s([a-z_]\w*)/g)) locals.add(name);
      return [...code.matchAll(/(?:^|[;&|]|\b(?:then|do|else)\s)\s*([a-z_]\w*)\+?=(?!=)/g)].map(([, name]) => name)
        .filter(name => !locals.has(name) && locals.add(name) && !new RegExp(`\\b${name}\\b`).test(outside))
        .map(name => problem('sh/local-vars', start + offset + 2, `${name} leaks out of the function. Declare it with local ${name}.`));
    });
  });
}

function codeProblems(text) {
  const lines = codeLines(text);
  const raw = text.split('\n');
  return [
    ...at(lines, code => SINGLE_BRACKET.test(code)).map(line => problem('sh/double-brackets', line, 'Use [[ ]] for tests in bash: no word splitting, and it supports && || and =~.')),
    ...at(lines, (code, index) => code.trim() && MESSAGE.test(raw[index]) && !TO_STDERR.test(code)).map(line => problem('sh/errors-to-stderr', line, 'Send errors and warnings to stderr (>&2) so stdout stays data.')),
    ...tempFileProblems(text, lines),
    ...localProblems(lines, raw),
    ...unsetTestProblems(text),
  ];
}

module.exports = { codeProblems };
