#!/usr/bin/env node
/**
 * Stop Gate Hook
 *
 * Stop hook that keeps the turn going while the work breaks a rule a script
 * can check: a problem the session added to a file it edited (the config's own
 * lint, then the project's ESLint and tsc on changed lines), a test the session
 * removed, a "tests pass" claim with no test run after the last edit, a plan
 * whose Verification skips the lint layer, or a dependency, package.json
 * script, or tooling file the session changed that nobody asked for and the
 * final message does not name, new logic with no test change in the session,
 * a score with no measured or eyeballed label, or a visual loop ledger
 * (cook/ROUNDS.md) whose last Stop check says the next round is due.
 * After three blocks in a row it lets the turn end and tells the user what is left;
 * a loop round newer than any it has seen does not count toward the three.
 */

const fs = require('fs');
const { readStdinJson } = require('../lib/hook-io');
const { sessionIdOf, transcriptPathOf, cwdOf } = require('../lib/tool-target');
const { pendingFiles, touchedFiles, recordCheck, loopRoundSeen, rememberLoopRound } = require('../lib/edit-state');
const { unbackedClaim, unlabeledScore } = require('../lib/evidence');
const { loopDue } = require('../lib/loop-ledger');
const { turnFacts, readTail, sessionTexts } = require('../lib/transcript');
const { blockStop, notifyUser } = require('../lib/hook-output');
const { sessionBaseline } = require('../lint/session-baseline');
const { lintSessionFilesAsync } = require('../lint/run-worker');
const { projectProblems } = require('../lint/project-tools');
const { removedTests } = require('../lint/test-count');
const { formatProblems } = require('../lint/report');
const { kindOf } = require('../lint/file-kinds');
const { latestPlanProblem, planFileProblems } = require('../lint/plan-check');
const { unrequestedChanges, UNREQUESTED_HEADER } = require('../lint/scope-check');
const { isScratch } = require('../lint/scope-files');
const { untestedSource } = require('../lint/test-gap');

const MAX_BLOCKS = 3;
const TRANSCRIPT_TAIL_BYTES = 4 * 1024 * 1024;
// The hook's own timeout is 180s; the checks share a budget below it
const BUDGET_MS = 150000;

/** Changes nobody asked for that neither this reply nor a reply that ended an earlier turn named */
function unrequestedFor(files, baselineOf, transcript, message) {
  const { userTexts, turnReplies } = sessionTexts(transcript);
  return unrequestedChanges(files, baselineOf, { userTexts, finalMessage: [...turnReplies, message].join('\n') });
}

async function findings(input, deadline) {
  const sessionId = sessionIdOf(input);
  const pending = pendingFiles(sessionId).filter(file => fs.existsSync(file));
  const files = pending.filter(kindOf);
  const facts = turnFacts(readTail(transcriptPathOf(input), TRANSCRIPT_TAIL_BYTES));
  const baselineOf = file => sessionBaseline(sessionId, file);
  // The config lint, the project ESLint, and tsc only read the files, so they run side by side
  const [lint, project] = await Promise.all([lintSessionFilesAsync(sessionId, files, deadline - Date.now()), projectProblems(files, baselineOf, deadline)]);
  const message = input.last_assistant_message || facts.lastAssistantText;
  const touched = touchedFiles(sessionId).filter(file => fs.existsSync(file));
  return {
    problems: [...(lint.problems || []), ...project.problems, ...removedTests(files, baselineOf, facts.lastUserText), ...planFileProblems(pending)],
    claim: unbackedClaim(message, facts.toolCalls),
    label: unlabeledScore(message),
    loop: loopDue(touched),
    plan: latestPlanProblem([...facts.turnAssistantTexts, message]),
    unrequested: unrequestedFor(pending.filter(file => !isScratch(file, cwdOf(input))), baselineOf, transcriptPathOf(input), message),
    untested: untestedSource({ pending, touched, baselineOf, reply: message }),
    notes: [lint.failure, ...project.skipped].filter(Boolean),
  };
}

const unrequestedText = changes => `${UNREQUESTED_HEADER}\n${changes.map(change => `- ${change}`).join('\n')}\n` +
  'Undo each one. If the work truly needs it, keep it and name it in your final message (an upgrade with its new version), so the user decides.';
const LAST_MESSAGE = 'The user reads only your last message, so after the fix report the whole task again, not only the fix.';
const untestedText = files => `New logic with no test change in this session:\n${files.map(file => `- ${file}`).join('\n')}\n` +
  'Add or update the test that covers it. If no test is needed, say why in your final message ("No test needed: ...").';

function describe({ problems, claim, label, loop, plan, unrequested, untested }, cwd) {
  const parts = [];
  if (loop) parts.push(loop.reason);
  if (problems.length) parts.push(`Files you edited still break these rules:\n${formatProblems(problems, cwd)}`);
  if (claim) parts.push(claim);
  if (label) parts.push(label);
  if (plan) parts.push(plan);
  if (unrequested.length) parts.push(unrequestedText(unrequested));
  if (untested.length) parts.push(untestedText(untested));
  return parts.length ? [...parts, LAST_MESSAGE].join('\n\n') : '';
}

async function main() {
  const input = await readStdinJson();
  const sessionId = sessionIdOf(input);
  const result = await findings(input, Date.now() + BUDGET_MS);
  const reason = describe(result, cwdOf(input));
  if (!reason) {
    recordCheck(sessionId, { passed: true });
    if (result.notes.length) notifyUser(result.notes.join('\n'));
    return;
  }
  // A newer loop round is progress, so it holds the turn without counting toward the release
  if (result.loop && result.loop.round > loopRoundSeen(sessionId)) {
    rememberLoopRound(sessionId, result.loop.round);
    blockStop(reason);
    return;
  }
  if (recordCheck(sessionId, { passed: false }) > MAX_BLOCKS) {
    recordCheck(sessionId, { passed: true });
    notifyUser(`The agent stopped with these rule problems still open:\n${reason}`);
    return;
  }
  blockStop(reason);
}

main().catch(error => {
  console.error(`[stop-gate] skipped: ${error.message}`);
});
