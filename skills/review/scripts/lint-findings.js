#!/usr/bin/env node
/**
 * The deterministic reviewer: run the lint layer (~/.claude/scripts/lint) on
 * the review's changed files and write each problem the change added as a
 * finding in the review-base output format, to $ASSETS_DIR/agent-lint.json.
 * Local mode compares each file with its text at FIXED_POINT; GitHub mode
 * lints the files at the PR head and keeps the lines the PR's diff added.
 *
 *   node ~/.claude/skills/review/scripts/lint-findings.js <REVIEW_ENV>
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const LINT = path.join(__dirname, '..', '..', '..', 'scripts', 'lint');
const { lintText } = require(path.join(LINT, 'engine'));
const { kindOf } = require(path.join(LINT, 'file-kinds'));
const { addedSince } = require(path.join(LINT, 'session-check'));
const { repoRoot, textAt } = require(path.join(LINT, 'git-files'));

const ENV_KEYS = ['MODE', 'ASSETS_DIR', 'CHANGED_FILES_FILE', 'FIXED_POINT', 'FILES_DIR', 'DIFFS_DIR'];
// Problems that break the code or leak a secret block the merge; the rest are standards the team should meet
const BLOCKING = new Set([
  'parse', 'claude-rules/no-library-mock', 'claude-rules/no-internal-mock', 'claude-rules/no-internal-spy', 'claude-rules/no-focused-or-skipped-test',
  'claude-rules/no-fetch-mock', 'claude-rules/no-shared-test-state', 'claude-rules/no-conditional-expect', 'claude-rules/await-async-test-calls',
  'react-hooks/rules-of-hooks', 'ci/no-run-injection', 'ci/pull-request-target', 'docker/no-secret-env',
]);
// A PR review fetches the changed files only, so a rule that reads a neighbouring file cannot judge them
const NEEDS_NEIGHBOURS = new Set(['docker/dockerignore']);

function readEnv(file) {
  const script = `set -a; . "$1"; printf '%s\\0' ${ENV_KEYS.map(key => `"$${key}"`).join(' ')}`;
  const values = spawnSync('bash', ['-c', script, '_', file], { encoding: 'utf8' }).stdout.split('\0');
  return Object.fromEntries(ENV_KEYS.map((key, index) => [key, values[index] || '']));
}

/** A finding in the review-base Agent Output Format; the code pattern is the start of the changed line */
function toFinding(filePath, problem, lineText) {
  const prefix = BLOCKING.has(problem.ruleId) ? '[Blocker]' : '[Nice to have]';
  const pattern = (lineText || '').trim().slice(0, 50);
  const comment = `${problem.message} (${problem.ruleId})`;
  return pattern.length >= 5 ? { type: 'inline', prefix, file_path: filePath, code_pattern: pattern, comment, source: 'lint' } : { type: 'general', prefix, file_path: filePath, comment, source: 'lint' };
}

async function localFindings(env, changed) {
  const root = repoRoot(process.cwd());
  const findings = [];
  for (const relative of changed) {
    const file = path.join(root, relative);
    if (!kindOf(file) || !fs.existsSync(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    const lines = text.split('\n');
    (await addedSince(file, text, textAt(root, env.FIXED_POINT || 'HEAD', file))).forEach(problem => findings.push(toFinding(relative, problem, lines[problem.line - 1])));
  }
  return findings;
}

/** Line numbers a unified diff adds in the new file */
function addedLines(diff) {
  const added = new Set();
  let line = 0;
  diff.split('\n').forEach(content => {
    const hunk = /^@@ -\S+ \+(\d+)/.exec(content);
    if (hunk) line = Number(hunk[1]);
    else if (content.startsWith('+') && !content.startsWith('+++')) added.add(line++);
    else if (!content.startsWith('-') && line) line += 1;
  });
  return added;
}

async function githubFindings(env, changed) {
  const mirror = fs.mkdtempSync(path.join(os.tmpdir(), 'review-lint-'));
  fs.writeFileSync(path.join(mirror, 'package.json'), '{}');
  const findings = [];
  try {
    for (const relative of changed) {
      const safe = relative.replace(/\//g, '_');
      const content = path.join(env.FILES_DIR, `${safe}.content`);
      const file = path.join(mirror, relative);
      if (!fs.existsSync(content) || !kindOf(file)) continue;
      const text = fs.readFileSync(content, 'utf8');
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, text);
      const diffFile = path.join(env.DIFFS_DIR, `${safe}.diff`);
      const added = addedLines(fs.existsSync(diffFile) ? fs.readFileSync(diffFile, 'utf8') : '');
      const lines = text.split('\n');
      (await lintText(file, text)).filter(problem => added.has(problem.line) && !NEEDS_NEIGHBOURS.has(problem.ruleId))
        .forEach(problem => findings.push(toFinding(relative, problem, lines[problem.line - 1])));
    }
  } finally {
    fs.rmSync(mirror, { recursive: true, force: true });
  }
  return findings;
}

async function main([envFile]) {
  if (!envFile || !fs.existsSync(envFile)) throw new Error('Usage: lint-findings.js <REVIEW_ENV>');
  const env = readEnv(envFile);
  const changed = fs.readFileSync(env.CHANGED_FILES_FILE, 'utf8').split('\n').filter(Boolean);
  const findings = env.MODE === 'github' ? await githubFindings(env, changed) : await localFindings(env, changed);
  fs.writeFileSync(path.join(env.ASSETS_DIR, 'agent-lint.json'), `${JSON.stringify(findings, null, 2)}\n`);
  console.log(`lint: ${findings.length} finding(s) in agent-lint.json`);
}

main(process.argv.slice(2)).catch(error => {
  console.error(`lint-findings: ${error.message}`);
  process.exitCode = 1;
});
