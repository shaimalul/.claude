#!/usr/bin/env node
/**
 * Scans a draft a person will read (a message, a comment, a PR body) for the
 * mechanical AI Tells of text-writer-base, and names the fix for each hit.
 *
 * Usage: node check-text.js <file|->   exit 1 when a tell is found
 */

const fs = require('fs');
const { WORD_SWAPS, PHRASES, LABEL, BOLD_LABEL, JARGON, EMOJI } = require('./voice-tells');

const MAX_WORDS = 30;
const FENCE = /^\s*(?:`{3,}|~{3,})/;
const URL = /\b(?:https?:\/\/|www\.)[^\s)\]>]*[^\s.,;:!?)\]>'"]/g;
const blank = match => ' '.repeat(match.length);

/** Lines outside code fences, with code spans and URLs blanked so columns stay true */
function proseLines(text) {
  const lines = [];
  let inFence = false;
  text.split('\n').forEach((raw, index) => {
    if (FENCE.test(raw)) inFence = !inFence;
    else if (!inFence) lines.push({ line: index + 1, text: raw.replace(/`[^`\n]*`/g, blank).replace(URL, blank) });
  });
  return lines;
}

const problem = (ruleId, line, column, message) => ({ ruleId, line, column, message });

/** Every match of every pattern in one line, as problems */
function matchAll(entry, patterns, ruleId, messageOf) {
  return patterns.flatMap(pattern => {
    const [regex, extra] = Array.isArray(pattern) ? pattern : [pattern];
    return [...entry.text.matchAll(regex)].map(match => problem(ruleId, entry.line, match.index + 1, messageOf(match[0].trim(), extra)));
  });
}

const wordsOf = sentence => sentence.split(/\s+/).filter(word => /[\p{L}\p{N}]/u.test(word));

/** The sentences of one line; "e.g." and "i.e." do not end one */
const sentencesOf = text => text.replace(/\b(e\.g|i\.e|etc|vs)\./gi, '$1')
  .split(/(?<=[.!?])\s+/).filter(sentence => wordsOf(sentence).length);

/** Sentences longer than MAX_WORDS words */
function longSentences(entry) {
  return sentencesOf(entry.text)
    .filter(sentence => wordsOf(sentence).length > MAX_WORDS)
    .map(() => problem('tw/long-sentence', entry.line, 1, `Sentence over ${MAX_WORDS} words. Split it: one idea per sentence.`));
}

function lineProblems(entry) {
  const label = LABEL.test(entry.text) || BOLD_LABEL.test(entry.text)
    ? [problem('tw/label', entry.line, 1, 'Label or mini-heading inside a message. Drop it and say the point in a plain sentence.')]
    : [];
  return [
    ...matchAll(entry, WORD_SWAPS, 'tw/word-swap', (word, swap) => `"${word}": write "${swap}".`),
    ...matchAll(entry, PHRASES, 'tw/ai-phrase', phrase => `"${phrase}" is an AI Tell. Cut it, or say the point plainly.`),
    ...matchAll(entry, [/[—–]/g], 'tw/dash', () => 'Em or en dash. Use a period or a comma.'),
    ...matchAll(entry, [EMOJI], 'tw/emoji', emoji => `Emoji ${emoji}. Cut it.`),
    ...matchAll(entry, JARGON, 'tw/jargon', word => `"${word}" is a skill's thinking word. Write the plain question or answer.`),
    ...label,
    ...longSentences(entry),
  ];
}

const keyOf = item => `${item.line}:${item.column}:${item.ruleId}`;

/** Every AI Tell in `text`, sorted by position, one per rule and column */
function checkText(text) {
  const seen = new Set();
  return proseLines(text).flatMap(lineProblems)
    .filter(item => !seen.has(keyOf(item)) && seen.add(keyOf(item)))
    .sort((a, b) => a.line - b.line || a.column - b.column);
}

/** Prints problems as "<line> <rule> <fix>" and returns the exit code */
function report(problems) {
  problems.forEach(item => process.stdout.write(`${item.line} ${item.ruleId} ${item.message}\n`));
  if (!problems.length) process.stdout.write('No mechanical problems found. Now read it for the judgment ones.\n');
  return problems.length ? 1 : 0;
}

const readInput = target => fs.readFileSync(!target || target === '-' ? 0 : target, 'utf8');

if (require.main === module) process.exitCode = report(checkText(readInput(process.argv[2])));

module.exports = { checkText, proseLines, sentencesOf, report, readInput, problem };
