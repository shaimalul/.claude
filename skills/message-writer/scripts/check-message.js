#!/usr/bin/env node
/**
 * Checks a message the user sends as himself against its channel's shape and
 * layout, then runs the text-writer-base voice checks on it.
 *
 * Usage: node check-message.js [--channel=<name>] [--pronouns-given] <file|->   exit 1 on a hit, 2 on bad usage
 * `--pronouns-given`: the user's own words use the he or she the draft repeats
 */

const path = require('path');
const { checkText, proseLines, sentencesOf, report, readInput, problem } = require(path.join(__dirname, '..', '..', 'text-writer-base', 'scripts', 'check-text'));

// Most sentences a channel takes; `plain` channels paste as plain text, so markdown shows raw
const CHANNELS = {
  slack: { max: 4, plain: true },
  thread: { max: 2, plain: true },
  'pr-comment': { max: 2, plain: false },
  'pr-reply': { max: 2, plain: false },
  jira: { max: 4, plain: true },
  email: { max: 5, plain: true },
};

const LIST_ITEM = /^\s*(?:[-*•]|\d+\.)\s/;
const GREETING = /^\s*(?:(?:hi|hey|hello|dear)\b[^.!?]*|\S+),\s*$/i;
const isSignOff = text => text.trim().split(/\s+/).length <= 3 && !/[.!?:]\s*$/.test(text);

/** Prose lines that hold sentences: no list items, and no email greeting or sign-off */
function bodyLines(lines, channel) {
  const filled = lines.filter(entry => entry.text.trim() && !LIST_ITEM.test(entry.text));
  if (channel !== 'email') return filled;
  const start = GREETING.test(filled[0]?.text || '') ? 1 : 0;
  const end = filled.length > start + 1 && isSignOff(filled.at(-1).text) ? -1 : undefined;
  return filled.slice(start, end);
}

function shapeProblems(lines, channel) {
  const body = bodyLines(lines, channel);
  const count = body.reduce((sum, entry) => sum + Math.max(1, sentencesOf(entry.text).length), 0);
  const tooLong = count > CHANNELS[channel].max
    ? [problem('mw/length', body[0].line, 1, `${count} sentences; a ${channel} message takes at most ${CHANNELS[channel].max}. Cut to the point.`)]
    : [];
  // Plain channels show every line break as written; on GitHub the review comment style owns the layout
  const crowded = body.filter(entry => CHANNELS[channel].plain && sentencesOf(entry.text).length > 1)
    .map(entry => problem('mw/sentence-per-line', entry.line, 1, 'Two sentences on one line. Break the line after each sentence.'));
  return [...tooLong, ...crowded];
}

const MARKDOWN = /^#{1,6}\s|\[[^\]]+\]\(|\*\*[^*\s][^*]*\*\*/;

function layoutProblems(lines, channel) {
  if (!CHANNELS[channel].plain) {
    return lines.filter(entry => /^\s*•/.test(entry.text))
      .map(entry => problem('mw/bullet', entry.line, 1, 'GitHub renders markdown. Start list items with "- ", not "•".'));
  }
  return lines.flatMap(entry => [
    ...(MARKDOWN.test(entry.text) ? [problem('mw/markdown', entry.line, 1, 'Markdown shows raw in this channel. Drop the heading or bold; write a link as the bare URL.')] : []),
    ...(/^\s*[-*]\s/.test(entry.text) ? [problem('mw/bullet', entry.line, 1, 'Start list items with "• " (or "1." for steps); "-" shows raw here.')] : []),
  ]);
}

const GENDERED = /\b(?:she|he|her|hers|him|his|herself|himself)\b/i;

const genderProblems = lines =>
  lines.filter(entry => GENDERED.test(entry.text))
    .map(entry => problem('mw/guessed-gender', entry.line, 1, 'A name does not tell the gender. Write the name or "they"; when the user wrote he or she, pass --pronouns-given.'));

/** Every channel, layout, gender, and voice problem of a message, sorted by line */
function checkMessage(text, channel = 'slack', { pronounsGiven = false } = {}) {
  const lines = proseLines(text);
  return [...shapeProblems(lines, channel), ...layoutProblems(lines, channel), ...(pronounsGiven ? [] : genderProblems(lines)), ...checkText(text)]
    .sort((a, b) => a.line - b.line || a.column - b.column);
}

function main(args) {
  const channel = (args.find(arg => arg.startsWith('--channel=')) || '--channel=slack').slice('--channel='.length);
  if (!CHANNELS[channel]) {
    process.stderr.write(`Unknown channel "${channel}". Use one of: ${Object.keys(CHANNELS).join(', ')}.\n`);
    return 2;
  }
  const text = readInput(args.find(arg => !arg.startsWith('--')));
  return report(checkMessage(text, channel, { pronounsGiven: args.includes('--pronouns-given') }));
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));

module.exports = { checkMessage, CHANNELS };
