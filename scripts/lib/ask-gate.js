/**
 * An "ask" is a checkpoint only where a person sees the prompt. A session in
 * bypassPermissions or dontAsk is the user's choice to work without prompts, so
 * an ask-list step runs there. The deny list is the limit that holds in every
 * session, so a step the guard could not check against it is denied there.
 */

const { askToolUse, denyToolUse } = require('./hook-decision');

// Modes where no one answers an ask: bypassPermissions approves it, dontAsk denies it
const UNATTENDED = new Set(['bypassPermissions', 'dontAsk']);

const UNCHECKED =
  'This session approves every prompt on its own (bypassPermissions or dontAsk), so no one would see the question, ' +
  'and the guard could not check this step against the deny list. Stop and tell the user what you want to run and why. ' +
  'It runs once the session is back in a mode that shows prompts and they approve it.';

/** Whether no one would see a prompt in the session behind a hook payload */
const isUnattended = input => UNATTENDED.has(input?.permission_mode);

/** Ask the user before an ask-list step; where no one would see the prompt, the step runs */
function askOrAllow(input, reason) {
  if (isUnattended(input)) process.exit(0);
  askToolUse(reason);
}

/** Ask the user before a step the guard could not check; where no one would see the prompt, deny it */
function askOrDeny(input, reason) {
  if (isUnattended(input)) denyToolUse(`BLOCKED: ${reason} ${UNCHECKED}`);
  askToolUse(reason);
}

module.exports = { askOrAllow, askOrDeny };
