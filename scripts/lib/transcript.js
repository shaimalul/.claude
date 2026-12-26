/**
 * Read a host transcript (JSONL). Two shapes exist: Claude Code's
 * `{"type":"assistant","message":{"content":[...]}}` and an event log
 * `{"type":"assistant.message","data":{"content":...}}`, with tool calls as
 * `tool.execution_start` events and user prompts as `user.message`.
 */

const fs = require('fs');

/** Parse one JSONL line, or null when it is not valid JSON */
function parseLine(line) {
  try {
    return JSON.parse(line);
  } catch {
    return null;
  }
}

const entriesOf = transcript => transcript.split('\n').map(parseLine).filter(Boolean);
const textBlocks = content => (Array.isArray(content) ? content.filter(block => block?.type === 'text').map(block => block.text).join('\n') : null);

/** The text of one transcript entry when the agent wrote it, otherwise null */
function assistantTextOf(entry) {
  if (entry?.type === 'assistant.message') return typeof entry.data?.content === 'string' ? entry.data.content : null;
  if (entry?.type !== 'assistant') return null;
  const content = entry.message?.content;
  return typeof content === 'string' ? content : textBlocks(content);
}

/** A subagent's message in the parent transcript: an event log tags it with the agent, Claude Code marks it a sidechain */
const fromSubagent = entry => Boolean(entry?.agentId || entry?.isSidechain || /^agent-/.test(entry?.data?.source ?? ''));

/** The text of one entry when the user wrote it (not a tool result or a subagent prompt), otherwise null */
function userTextOf(entry) {
  if (fromSubagent(entry)) return null;
  if (entry?.type === 'user.message') return typeof entry.data?.content === 'string' ? entry.data.content : null;
  if (entry?.type !== 'user') return null;
  const content = entry.message?.content;
  return typeof content === 'string' ? content : textBlocks(content) || null;
}

/** Tool calls of one entry, as { name, command } */
function toolCallsOf(entry) {
  if (entry?.type === 'tool.execution_start') return [{ name: entry.data?.toolName || '', command: entry.data?.arguments?.command || '' }];
  if (entry?.type !== 'assistant' || !Array.isArray(entry.message?.content)) return [];
  return entry.message.content.filter(block => block?.type === 'tool_use').map(block => ({ name: block.name || '', command: block.input?.command || '' }));
}

/** The text of the last `count` assistant messages, oldest first */
function latestAssistantTexts(transcript, count) {
  return entriesOf(transcript).map(assistantTextOf).filter(text => text).slice(-count);
}

/** The parts of a transcript a turn-end check needs, parsed once */
function turnFacts(transcript) {
  const entries = entriesOf(transcript);
  const lastUser = entries.findLastIndex(entry => userTextOf(entry));
  return {
    toolCalls: entries.flatMap(toolCallsOf),
    lastUserText: entries.map(userTextOf).filter(text => text).at(-1) || '',
    turnAssistantTexts: entries.slice(lastUser + 1).map(assistantTextOf).filter(text => text),
    lastAssistantText: entries.map(assistantTextOf).filter(text => text).at(-1) || '',
  };
}

/** The last `bytes` of a file as text ('' when it cannot be read), starting at a whole line */
function readTail(file, bytes) {
  try {
    const size = fs.statSync(file).size;
    const fd = fs.openSync(file, 'r');
    const buffer = Buffer.alloc(Math.min(size, bytes));
    fs.readSync(fd, buffer, 0, buffer.length, size - buffer.length);
    fs.closeSync(fd);
    const text = buffer.toString('utf8');
    return buffer.length < size ? text.slice(text.indexOf('\n') + 1) : text;
  } catch {
    return '';
  }
}

// A transcript past this size is read from its tail only, so the hook stays inside its timeout
const MAX_FULL_READ_BYTES = 256 * 1024 * 1024;

/** The whole transcript, or its tail past the size cap: a long session's first request sits far before the tail */
function readWhole(file) {
  try {
    return fs.statSync(file).size > MAX_FULL_READ_BYTES ? readTail(file, MAX_FULL_READ_BYTES) : fs.readFileSync(file, 'utf8');
  } catch {
    return '';
  }
}

/** The user's messages and the replies that ended each earlier turn, oldest first, from the whole transcript */
function sessionTexts(file) {
  const entries = readWhole(file).split('\n').filter(line => line.includes('"user') || line.includes('"assistant')).map(parseLine).filter(Boolean);
  const userTexts = [];
  const turnReplies = [];
  let lastReply = null;
  for (const entry of entries.filter(item => !fromSubagent(item))) {
    const user = userTextOf(entry);
    if (user) {
      userTexts.push(user);
      if (lastReply) turnReplies.push(lastReply);
      lastReply = null;
    } else lastReply = assistantTextOf(entry) || lastReply;
  }
  return { userTexts, turnReplies };
}

/** Every message the user wrote, oldest first */
const allUserTexts = file => sessionTexts(file).userTexts;

module.exports = { parseLine, latestAssistantTexts, turnFacts, readTail, allUserTexts, sessionTexts };
