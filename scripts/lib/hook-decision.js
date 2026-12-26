/**
 * PreToolUse decision signalling.
 *
 * Exit code 2 blocks the call and gives the agent the reason from stderr.
 * An "ask" is a JSON decision on stdout, which Claude Code reads only on exit 0.
 */

const { log, output } = require('./hook-io');

const DENY_EXIT_CODE = 2;

/** Block the pending tool call and explain why */
function denyToolUse(reason) {
  log(reason);
  process.exit(DENY_EXIT_CODE);
}

/** Put the pending tool call in front of the user; where no user can answer, the host treats it as deny */
function askToolUse(reason) {
  output({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: reason } });
  log(reason);
  process.exit(0);
}

module.exports = { denyToolUse, askToolUse };
