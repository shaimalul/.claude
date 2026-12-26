#!/usr/bin/env node
/**
 * Check a commit-all plan and print the one commit chain to run.
 * The plan is JSON: [{ "message": "feat: add x", "files": ["src/x.ts"] }, ..., { "skip": ["notes.txt"] }].
 * Every changed path (tracked change or untracked file) sits in exactly one group or the skip list,
 * no group mixes tests with the code they cover, and each message passes the same commit rules edit-content-guard.js applies.
 *
 *   node check-plan.js <plan.json | ->   exit 0 and the chain; exit 1 and `FAIL plan/<id> ...` lines
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const SCRIPTS = path.join(__dirname, '..', '..', '..', 'scripts');
const { commandRuleViolation } = require(path.join(SCRIPTS, 'lib', 'command-rules'));
const { kindOf, isTestFile } = require(path.join(SCRIPTS, 'lint', 'file-kinds'));

const gitList = args => (spawnSync('git', args, { encoding: 'utf8' }).stdout || '').split('\0').filter(Boolean);
const changedPaths = () => new Set([
  ...gitList(['diff', 'HEAD', '--name-only', '--no-renames', '-z']),
  ...gitList(['ls-files', '--others', '--exclude-standard', '-z']),
]);
const quote = text => `"${text.replace(/["\\$`]/g, '\\$&')}"`;

const isCode = file => ['code', 'python'].includes(kindOf(file));

/** Why one group holds tests beside the code they cover, or nothing */
function mixedTests({ message, files = [] }) {
  const tests = files.filter(isCode).filter(isTestFile);
  const hasSource = files.some(file => isCode(file) && !isTestFile(file));
  return tests.length && hasSource ? [`plan/mixed-tests "${message}" holds code and its tests; move ${tests.join(', ')} to a test: commit`] : [];
}

function planProblems(plan, changed) {
  const problems = [];
  const placed = new Map(plan.flatMap(entry => entry.skip || []).map(file => [file, 'skip']));
  if (!plan.some(entry => !entry.skip)) problems.push('plan/empty the plan has no commit group; with no changes, report "Nothing to commit"');
  plan.filter(entry => !entry.skip).forEach(({ message = '', files = [] }, index) => {
    if (!message || files.length === 0) problems.push(`plan/empty group ${index + 1} needs a message and at least one file`);
    const reason = message && commandRuleViolation(`git commit -m ${quote(message)}`, process.cwd());
    if (reason) problems.push(`plan/message "${message}" ${reason}`);
    files.forEach(file => {
      if (placed.has(file)) problems.push(`plan/duplicate ${file} is in groups ${placed.get(file)} and ${index + 1}; keep it in one`);
      else placed.set(file, index + 1);
      if (!changed.has(file)) problems.push(`plan/unknown ${file} has no change to commit; drop it`);
    });
  });
  problems.push(...plan.flatMap(mixedTests));
  [...changed].filter(file => !placed.has(file)).forEach(file => problems.push(`plan/missing ${file} is changed but in no group; add it to one, or to the skip list`));
  return problems;
}

/** One shell call, so git-guardrails asks the user once for the whole plan */
const chain = plan => ['git reset -q', ...plan.map(({ message, files }) => `git add -- ${files.map(quote).join(' ')} && git commit -m ${quote(message)}`)].join(' && \\\n');

function main([source]) {
  if (!source) throw new Error('usage: check-plan.js <plan.json | ->');
  const plan = JSON.parse(fs.readFileSync(source === '-' ? 0 : source, 'utf8'));
  const problems = planProblems(plan, changedPaths());
  problems.forEach(problem => console.log(`FAIL ${problem}`));
  if (problems.length === 0) console.log(chain(plan.filter(entry => !entry.skip)));
  return problems.length > 0 ? 1 : 0;
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
