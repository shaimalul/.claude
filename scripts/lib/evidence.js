/**
 * Evidence before claims: a "tests pass" or "build is green" claim needs a
 * test command that ran after the last edit of the turn, and a score names
 * its source, measured or eyeballed.
 */

const { WRITE_TOOLS } = require('./tool-target');

const CLAIM = /\b(?:all\s+)?(?:\d+\s*\/\s*\d+\s+)?(?:unit\s+|e2e\s+)?tests?\s+(?:now\s+)?(?:pass(?:es|ed|ing)?|are\s+(?:passing|green)|green|succeed\w*)\b|\b(?:test suite|build|lint|type[- ]?check)\s+(?:is\s+|now\s+)?(?:passing|passes|green|clean)\b|\ball (?:checks|tests) pass\w*\b/i;
const TEST_COMMAND = /\b(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?(?:test|t)\b|\b(?:npx|pnpx|bunx)\s+(?:vitest|jest|playwright|cypress|mocha|ava|tsc)\b|\b(?:vitest|jest|pytest|mocha|playwright\s+test|cypress\s+run)\b|\bnode\s+--test\b|\b(?:go|cargo|dotnet)\s+test\b|\bpython3?\s+-m\s+(?:pytest|unittest)\b|\bmake\s+(?:test|check)\b|\btox\b/;
const TEST_TOOLS = /^(?:runTests|run_tests|runtests)$/i;

const lastIndex = (calls, predicate) => calls.reduce((found, call, index) => (predicate(call) ? index : found), -1);

// "Run npm test to confirm all tests pass" plans a check; "I ran it to confirm all tests pass" claims one
const PLANNED = /\b(?:to (?:confirm|check|verify|ensure|see)|make sure|until|once|if|whether)\b/i;
const ALREADY_RAN = /\bran\b/i;

const isPlanned = before => PLANNED.test(before) && !ALREADY_RAN.test(before);

/** The first match in `message` that says a check passed, leaving out planned checks */
function finishedClaim(message) {
  const claims = [...(message || '').matchAll(new RegExp(CLAIM, 'gi'))];
  return claims.find(claim => !isPlanned(message.slice(0, claim.index).split(/[.!?\n]/).pop()));
}

/** Why `message` claims more than the tool calls show, or null */
function unbackedClaim(message, toolCalls) {
  const claim = finishedClaim(message);
  if (!claim) return null;
  const lastEdit = lastIndex(toolCalls, call => WRITE_TOOLS.has(call.name.toLowerCase()));
  const lastTest = lastIndex(toolCalls, call => TEST_TOOLS.test(call.name) || TEST_COMMAND.test(call.command));
  if (lastEdit === -1 || lastTest > lastEdit) return null;
  return `You wrote "${claim[0]}", but no test command ran after your last edit. Run the checks now and quote the command and its result, or take the claim out.`;
}

const SCORE_WORD = /\b(?:scores?|scored|similarity|critics?|rated|rating)\b/i;
const SCORE_NUMBER = /\b\d{1,3}(?:\.\d+)?\s*(?:%|\/\s*100?\b)/;
const SCORE_SOURCE = /\b(?:measured|eyeballed|self-scored)\b/i;

/** Why a line of `message` gives a score without saying where it came from, or null */
function unlabeledScore(message) {
  const line = (message || '').split('\n').find(text => SCORE_WORD.test(text) && SCORE_NUMBER.test(text) && !SCORE_SOURCE.test(text));
  if (!line) return null;
  return `This line gives a score without its source: "${line.trim()}". Say measured (a command produced it) or eyeballed (a model or a person judged it).`;
}

module.exports = { unbackedClaim, unlabeledScore };
