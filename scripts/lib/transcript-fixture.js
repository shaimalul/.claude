/**
 * Synthetic transcript JSONL for hook tests.
 *
 * The transcript format is internal to the host, so these fixtures only
 * reproduce the shape the evaluate-* hooks actually depend on: a flat
 * `"type":"user"` count for session length, and assistant text for pattern scoring.
 * Hooks needing the final assistant text should read `last_assistant_message`
 * off the Stop payload instead - see lib/hook-payload.js.
 */

const fs = require('fs');
const path = require('path');

/** One user entry, matching the `"type":"user"` shape the hooks count */
function userLine(text) {
  return JSON.stringify({ type: 'user', message: { role: 'user', content: text } });
}

/** One assistant entry with a single text block */
function assistantLine(text) {
  return JSON.stringify({
    type: 'assistant',
    message: { role: 'assistant', content: [{ type: 'text', text }] },
  });
}

/**
 * Build a transcript.
 * @param {{userMessages?: number, assistantTexts?: string[], extraText?: string,
 *          malformedTail?: boolean}} spec
 */
function buildTranscript(spec = {}) {
  const { userMessages = 12, assistantTexts = [], extraText = '', malformedTail = false } = spec;

  const lines = [];
  for (let i = 0; i < userMessages; i += 1) lines.push(userLine(`user message ${i + 1}`));
  assistantTexts.forEach(text => lines.push(assistantLine(text)));
  if (extraText) lines.push(assistantLine(extraText));
  if (malformedTail) lines.push('{ this is not valid json');

  return `${lines.join('\n')}\n`;
}

/**
 * An event-log transcript: one agentic prompt drives many tool calls, logged as
 * `user.message` and `tool.execution_complete` entries.
 * @param {{userMessages?: number, toolResults?: number, extraText?: string, toolText?: string}} spec
 */
function buildEventTranscript(spec = {}) {
  const { userMessages = 1, toolResults = 11, extraText = '', toolText = '' } = spec;
  const event = (type, data) => JSON.stringify({ type, data });
  const lines = [event('session.start', { producer: 'agent' })];
  for (let i = 0; i < userMessages; i += 1) lines.push(event('user.message', { content: `prompt ${i + 1}` }));
  for (let i = 0; i < toolResults; i += 1) lines.push(event('tool.execution_complete', { result: toolText || `ok ${i + 1}` }));
  lines.push(event('assistant.message', { content: extraText || 'done' }));
  return `${lines.join('\n')}\n`;
}

/** Write a transcript into `dir` and return its path; `spec.format: 'events'` writes the event-log shape */
function writeTranscript(dir, spec = {}) {
  fs.mkdirSync(dir, { recursive: true });
  const filePath = path.join(dir, 'transcript.jsonl');
  fs.writeFileSync(filePath, spec.format === 'events' ? buildEventTranscript(spec) : buildTranscript(spec));
  return filePath;
}

/** Text containing `count` distinct extraction-trigger phrases */
function triggerText(count) {
  const phrases = [
    'the issue was a stale cache entry',
    'turns out you need to flush before reading',
    'root cause was an unawaited promise',
    'discovered that the retry loop swallowed errors',
    'the trick is to pin the resolver version',
  ];
  return phrases.slice(0, count).join('. ');
}

/** Text containing `count` distinct exclusion phrases */
function exclusionText(count) {
  const phrases = [
    'the documentation says so',
    'this was straightforward',
    'a simple fix really',
    'just need to bump the version',
    'it behaved as expected',
  ];
  return phrases.slice(0, count).join('. ');
}

module.exports = {
  buildTranscript,
  buildEventTranscript,
  writeTranscript,
  triggerText,
  exclusionText,
  userLine,
  assistantLine,
};
