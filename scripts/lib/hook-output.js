/**
 * Output for the non-PreToolUse events. Claude Code validates hook output
 * against its schema and drops output that fails, so only its documented
 * fields are sent.
 */

const { output } = require('./hook-io');

/** A message the agent reads after a tool call; it lands beside the tool's own result, so say what the tool did */
const reportAfterTool = text => output({ decision: 'block', reason: text });

/** Keep the turn going, with the reason as the agent's next instruction */
const blockStop = reason => output({ decision: 'block', reason });

/** A message for the user */
const notifyUser = message => output({ systemMessage: message });

module.exports = { reportAfterTool, blockStop, notifyUser };
