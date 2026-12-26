#!/usr/bin/env node
/**
 * Lint On Edit Hook
 *
 * PostToolUse hook that lints each file an edit wrote with the rules this
 * config enforces and hands the problems the edit added back to the agent as
 * context, so it fixes them in its next step. It records the file for the
 * end-of-turn check in stop-gate.js. It never blocks a tool call, and starts
 * the linter only when the call wrote a file the lint owns.
 */

const path = require('path');
const { readStdinJson } = require('../lib/hook-io');
const { filePathsOf, commandOf, isMutatingPayload, sessionIdOf, cwdOf } = require('../lib/tool-target');
const { writtenPaths } = require('../lib/terminal-writes');
const { markPending, markTouched } = require('../lib/edit-state');
const { isLoopLedger } = require('../lib/loop-ledger');
const { claimOnce } = require('../lib/once-per-session');
const { reportAfterTool, notifyUser } = require('../lib/hook-output');
const { kindOf } = require('../lint/file-kinds');
const { isScopeFile } = require('../lint/scope-files');
const { planFileProblems } = require('../lint/plan-check');
const { warmUpTypes } = require('../lint/tsc-warm-up');
const { lintSessionFiles } = require('../lint/run-worker');
const { formatProblems } = require('../lint/report');

const TIMEOUT_MS = 25000;

async function main() {
  const input = await readStdinJson();
  const cwd = cwdOf(input);
  const sessionId = sessionIdOf(input);
  const targets = isMutatingPayload(input) ? filePathsOf(input).map(target => path.resolve(cwd, target)) : writtenPaths(commandOf(input), cwd);
  const written = [...new Set(targets)];
  const files = written.filter(kindOf);
  const scoped = written.filter(isScopeFile);
  if (scoped.length) markPending(sessionId, scoped);
  const ledgers = written.filter(isLoopLedger);
  if (ledgers.length) markTouched(sessionId, ledgers);
  const plans = planFileProblems(scoped);
  if (!files.length) {
    if (plans.length) reportAfterTool(`The edit was applied, but it broke these rules. Fix them before you continue:\n${formatProblems(plans, cwd)}`);
    return;
  }

  markPending(sessionId, files);
  warmUpTypes(sessionId, files);
  const result = lintSessionFiles(sessionId, files, TIMEOUT_MS);
  if (result.failure) {
    if (claimOnce('lint-failure-reported', sessionId)) notifyUser(result.failure);
    return;
  }
  const problems = [...result.problems, ...plans];
  if (problems.length) reportAfterTool(`The edit was applied, but it broke these rules. Fix them before you continue:\n${formatProblems(problems, cwd)}`);
}

main().catch(error => {
  console.error(`[lint-on-edit] skipped: ${error.message}`);
});
