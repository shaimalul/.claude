/**
 * Bash script rules from bash-patterns: the portable shebang, strict mode,
 * and no trap on RETURN; the rules that read the code live in shell-checks.js.
 * POSIX sh scripts and sourced libraries (no shebang) are left alone.
 */

const { problem } = require('./common');
const { codeProblems } = require('./shell-checks');

function lintShell(text) {
  const shebang = text.split('\n')[0];
  if (!/^#!.*\bbash\b/.test(shebang)) return [];
  const problems = [];
  if (/^#!\s*\/(?:usr\/)?bin\/bash\b/.test(shebang)) problems.push(problem('sh/env-bash', 1, 'Use #!/usr/bin/env bash so the script finds bash wherever it is installed.'));
  const sets = text.split('\n').filter(content => /^\s*set\s+[-+]/.test(content)).join(' ');
  const strict = /\s-\w*e|errexit/.test(sets) && /\s-\w*u|nounset/.test(sets) && /pipefail/.test(sets);
  if (!strict) problems.push(problem('sh/strict-mode', 1, 'Start the script with set -euo pipefail.'));
  text.split('\n').forEach((content, index) => {
    if (/\btrap\b.*\bRETURN\b/.test(content)) problems.push(problem('sh/no-trap-return', index + 1, 'trap ... RETURN leaks into the caller under set -u. Clean up in each return path, or trap EXIT in a script.'));
  });
  return [...problems, ...codeProblems(text)].sort((a, b) => a.line - b.line);
}

module.exports = { lintShell };
