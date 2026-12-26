/**
 * A plan names how its build is verified, and that includes the lint layer:
 * a `## Task Plan:` (plan-base) or a `# Phase N:` document (plan-to-docs) has a
 * Verification section that runs the lint CLI.
 */

const { readFile } = require('../lib/files');
const { isPlanFile } = require('./scope-files');

const PLAN_HEADING = /^#{1,3} (?:Task Plan:|Phase \d+:)/m;
const VERIFICATION = /^(#{2,4}) Verification\b.*$/m;
const LINT_CLI = /scripts\/lint\/cli\.js/;
const LINT_LINE = 'node ~/.claude/scripts/lint/cli.js --changed=<start point>';

/** The text of the Verification section, up to the next heading, or null when there is none */
function verificationOf(text) {
  const match = VERIFICATION.exec(text);
  if (!match) return null;
  const rest = text.slice(match.index + match[0].length);
  const next = rest.search(/^#{1,4} /m);
  return next === -1 ? rest : rest.slice(0, next);
}

/** Why `text`, when it is a plan, fails the check; null when it passes or is not a plan */
function planProblem(text) {
  if (typeof text !== 'string' || !PLAN_HEADING.test(text)) return null;
  const section = verificationOf(text);
  if (section === null) return `The plan has no Verification section. Add one with the commands that prove the build, including \`${LINT_LINE}\`.`;
  return LINT_CLI.test(section) ? null : `The plan's Verification section does not run the lint layer. Add \`${LINT_LINE}\`.`;
}

/** Why the latest plan among `texts` (oldest first) fails the check, or null */
const latestPlanProblem = texts => planProblem(texts.filter(text => PLAN_HEADING.test(text)).at(-1));

/** Plan files that fail the check, as lint problems */
const planFileProblems = files => files.filter(isPlanFile).flatMap(file => {
  const message = planProblem(readFile(file));
  return message ? [{ file, line: 1, ruleId: 'plan/verification', message }] : [];
});

module.exports = { planProblem, latestPlanProblem, planFileProblems, LINT_LINE };
