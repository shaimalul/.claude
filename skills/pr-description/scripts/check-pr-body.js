#!/usr/bin/env node
/**
 * Holds a PR body to the pr-description format: the What, Why, How and Testing
 * sections in order, no empty or template text, test evidence, and the
 * text-writer-base voice checks on the prose.
 *
 * Usage: node check-pr-body.js <file|->   exit 1 when a problem is found
 */

const path = require('path');
const { checkText, report, readInput, problem } = require(path.join(__dirname, '..', '..', 'text-writer-base', 'scripts', 'check-text'));

const REQUIRED = ['What', 'Why', 'How', 'Testing'];
const OPTIONAL = ['Breaking changes / Migration'];
const ORDER = [...REQUIRED, ...OPTIONAL];
const EMPTY_BULLET = /^\s*[-*]\s*$/;
const TEST_EVIDENCE = /`[^`]+`|\bnot (?:been )?run\b|\b(?:didn['’]t|did not|could not|couldn['’]t) run\b/i;

/** The body with HTML comments blanked, line numbers kept */
const withoutComments = text => text.replace(/<!--[\s\S]*?-->/g, comment => comment.replace(/[^\n]/g, ' '));

/** `## ` sections with their heading line and content lines */
function sectionsOf(lines) {
  const sections = [];
  lines.forEach((text, index) => {
    const heading = /^##\s+(.+?)\s*$/.exec(text);
    if (heading) sections.push({ name: heading[1], line: index + 1, content: [] });
    else sections.at(-1)?.content.push({ line: index + 1, text });
  });
  return sections;
}

function sectionProblems(sections) {
  const names = sections.map(section => section.name);
  const missing = REQUIRED.filter(name => !names.includes(name))
    .map(name => problem('pr/sections', 1, 1, `Missing "## ${name}". Keep ${REQUIRED.join(', ')} even when the body is short.`));
  let last = -1;
  const misplaced = sections.flatMap(section => {
    const index = ORDER.indexOf(section.name);
    if (index === -1) return [problem('pr/sections', section.line, 1, `"## ${section.name}" is not in the format. Use only ${ORDER.join(', ')}.`)];
    const outOfOrder = index < last;
    last = Math.max(last, index);
    return outOfOrder ? [problem('pr/sections', section.line, 1, `"## ${section.name}" is out of order. The order is ${ORDER.join(', ')}.`)] : [];
  });
  return [...missing, ...misplaced];
}

function contentProblems(section) {
  const filled = section.content.filter(entry => entry.text.trim() && !EMPTY_BULLET.test(entry.text));
  return [
    ...(filled.length ? [] : [problem('pr/empty-section', section.line, 1, `"## ${section.name}" is empty. Write it, or drop an optional section.`)]),
    ...section.content.filter(entry => EMPTY_BULLET.test(entry.text)).map(entry => problem('pr/empty-bullet', entry.line, 1, 'Empty bullet. Delete it.')),
    ...section.content.filter(entry => /^\s*\[[^\]]+\]\s*$|\b(?:TODO|TBD)\b/.test(entry.text))
      .map(entry => problem('pr/placeholder', entry.line, 1, 'Template text left in. Replace it with the real content.')),
    ...section.content.filter(entry => /\d+ files? changed|\d+ insertions?\(\+\)|\d+ deletions?\(-\)/.test(entry.text))
      .map(entry => problem('pr/stats', entry.line, 1, 'Diff stats. Reviewers see them on the PR; cut them.')),
  ];
}

function testingProblems(sections) {
  const testing = sections.find(section => section.name === 'Testing');
  const filled = testing?.content.filter(entry => entry.text.trim() && !EMPTY_BULLET.test(entry.text)) || [];
  if (!filled.length || filled.some(entry => TEST_EVIDENCE.test(entry.text))) return [];
  return [problem('pr/testing-evidence', filled[0].line, 1, 'Testing names no command. Write each command in backticks with its result, or say the tests were not run.')];
}

/** Every format and voice problem of a PR body, sorted by line */
function checkPrBody(text) {
  const clean = withoutComments(text);
  const sections = sectionsOf(clean.split('\n'));
  return [...sectionProblems(sections), ...sections.flatMap(contentProblems), ...testingProblems(sections), ...checkText(clean)]
    .sort((a, b) => a.line - b.line || a.column - b.column);
}

if (require.main === module) process.exitCode = report(checkPrBody(readInput(process.argv[2])));

module.exports = { checkPrBody };
