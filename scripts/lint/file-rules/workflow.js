/**
 * GitHub Actions rules from cicd-patterns: pinned actions, explicit
 * permissions, npm ci, the Node version from .nvmrc, OIDC instead of static
 * cloud keys, and no untrusted event text interpolated into a run script.
 * The job-level rules live in workflow-jobs.js.
 */

const { problem, numbered } = require('./common');
const { jobProblems } = require('./workflow-jobs');

const UNPINNED_REF = /^(?:main|master|HEAD|latest|develop|dev|trunk)$/;
const UNTRUSTED = /\$\{\{[^}]*\bgithub\.(?:event\.(?:pull_request|issue|comment|review|review_comment|discussion|head_commit|commits|pages)|head_ref)\b[^}]*\}\}/;
const STATIC_KEYS = /(?:aws-access-key-id|aws-secret-access-key|AWS_ACCESS_KEY_ID|AWS_SECRET_ACCESS_KEY)\s*:\s*\$\{\{\s*secrets\./;

/** Lines that are part of a run: script, as { line, text } */
function runLines(lines) {
  const result = [];
  let blockIndent = -1;
  lines.forEach(entry => {
    const indent = entry.text.search(/\S/);
    if (blockIndent >= 0 && (indent > blockIndent || !entry.text.trim())) return result.push(entry);
    blockIndent = -1;
    const run = /^(\s*)(?:-\s+)?run:\s*(.*)$/.exec(entry.text);
    if (!run) return undefined;
    if (/^[|>][-+]?\s*$/.test(run[2])) blockIndent = entry.text.indexOf('run:');
    else result.push({ line: entry.line, text: run[2] });
    return undefined;
  });
  return result;
}

function usesProblems(entry) {
  const uses = /^\s*(?:-\s+)?uses:\s*["']?([^\s"'#]+)/.exec(entry.text)?.[1];
  if (!uses || uses.startsWith('./') || uses.startsWith('docker://')) return [];
  const ref = uses.split('@')[1];
  return !ref || UNPINNED_REF.test(ref) ? [problem('ci/pinned-actions', entry.line, `${uses} is not pinned. Pin it to a release tag or a commit SHA.`)] : [];
}

function lineProblems(entry) {
  const problems = usesProblems(entry);
  if (/^\s*(?:node|python)-version:\s*(?!\$\{\{)\S/.test(entry.text)) problems.push(problem('ci/node-version-file', entry.line, 'Hardcoded runtime version. Use node-version-file: .nvmrc (python-version-file: .python-version).'));
  if (STATIC_KEYS.test(entry.text)) problems.push(problem('ci/oidc', entry.line, 'Static cloud keys from secrets. Federate with OIDC (permissions: id-token: write, role-to-assume).'));
  return problems;
}

function runProblems(entry) {
  const problems = [];
  const installs = entry.text.split(/&&|\|\||;/).some(part => /\bnpm\s+(?:install|i)\b/.test(part) && !/\s(?:-g|--global)\b/.test(part));
  if (installs) problems.push(problem('ci/no-npm-install', entry.line, 'Use npm ci in CI: it installs the lockfile exactly and fails when it is out of sync.'));
  if (UNTRUSTED.test(entry.text)) problems.push(problem('ci/no-run-injection', entry.line, 'Untrusted event text in a run script is a shell injection. Pass it through env: and use "$NAME".'));
  return problems;
}

function lintWorkflow(text, file) {
  const lines = numbered(text);
  const problems = [...lines.flatMap(lineProblems), ...runLines(lines).flatMap(runProblems), ...jobProblems(file, lines)];
  if (!/^\s*permissions:/m.test(text)) problems.push(problem('ci/permissions', 1, 'Declare permissions: explicitly (top level or per job), granting only what each job needs.'));
  if (/pull_request_target/.test(text) && /ref:\s*\$\{\{\s*github\.event\.pull_request\.head/.test(text)) {
    problems.push(problem('ci/pull-request-target', 1, 'pull_request_target with a checkout of the PR head runs untrusted code with secrets. Use pull_request.'));
  }
  return problems.sort((a, b) => a.line - b.line);
}

module.exports = { lintWorkflow };
