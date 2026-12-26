/**
 * The session note session-end writes and session-start points the agent to.
 */

const SESSION_NOTE_PLACEHOLDER = '[Session context goes here]';

/** True while a note still holds the untouched template, so it carries nothing worth reading */
const isEmptyNote = text => !text || text.includes(SESSION_NOTE_PLACEHOLDER);

module.exports = { SESSION_NOTE_PLACEHOLDER, isEmptyNote };
