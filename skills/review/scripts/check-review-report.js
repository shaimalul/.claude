/**
 * The report rules of review/REPORT.md that a script can decide, checked on the report
 * fragment: its four parts, the Result, the Standards rows, the Spec part with no spec,
 * and the pending review box in GitHub mode. The allowed Results and box headings are
 * read from REPORT.md, their single source.
 */

const fs = require('fs');
const path = require('path');
const { PREFIX_AT_START, PREFIXES } = require('./findings-format');

const REPORT_MD = fs.readFileSync(path.join(__dirname, '..', 'REPORT.md'), 'utf8');
const PARTS = ['result', 'agents', 'standards', 'spec'];
const RESULTS = /data-part="result">\[([^\]]+)\]/.exec(REPORT_MD)[1].split(' | ');
const NO_SPEC = 'No spec available.';
const STATES = REPORT_MD.split('## Pending Review States')[1].split('\n## ')[0].split('\n')
  .map(line => /^\| ([A-Z][^|]*?) +\|/.exec(line)?.[1]).filter(heading => heading && heading !== 'Heading');

const marker = part => `data-part="${part}"`;
/** The text after a part's marker, up to the end of the element that holds it */
const partOf = (report, part) => report.split(marker(part))[1]?.split(/<\/section>/)[0] ?? '';
const plain = html => html.replace(/<[^>]+>/g, '').trim();

function checkRows(standards, fail) {
  const rows = [...standards.matchAll(/<li\b([^>]*)>([\s\S]*?)<\/li>/g)].map(([, attrs, body]) => ({
    attrs, text: plain(/class="say"[^>]*>([\s\S]*?)<\/div>/.exec(body)?.[1] ?? ''),
  }));
  const ranks = rows.map(({ text }) => PREFIXES.findIndex(prefix => text.startsWith(prefix)));
  rows.forEach(({ attrs, text }, index) => {
    if (!PREFIX_AT_START.test(text)) fail(`Standards row ${index + 1} does not start its comment with a prefix such as [Blocker] (REPORT.md Rules)`);
    if (ranks[index] === 0 && !/class="[^"]*\bkey\b/.test(attrs)) fail(`Standards row ${index + 1} is a Blocker without class="key"`);
  });
  if (ranks.some((value, index) => index && value !== -1 && value < ranks[index - 1])) fail(`Standards rows are not in prefix order: ${PREFIXES.join(', ')}`);
}

/** Checks the report fragment; `hasSpec` says whether the run had a spec */
function checkReportRules(report, { mode, hasSpec }, fail) {
  PARTS.filter(part => !report.includes(marker(part))).forEach(part => fail(`report is missing its ${marker(part)} part (REPORT.md template)`));
  const result = plain(/data-part="result"[^>]*>([\s\S]*?)<\//.exec(report)?.[1] ?? '');
  if (report.includes(marker('result')) && !RESULTS.includes(result)) fail(`the Result "${result}" is not one of ${RESULTS.join(' | ')}`);
  checkRows(partOf(report, 'standards'), fail);
  if (!hasSpec && !partOf(report, 'spec').includes(NO_SPEC)) fail(`there is no spec.md, so the Spec part says "${NO_SPEC} The Spec axis was skipped."`);
  const boxes = [...report.matchAll(/class="box"[^>]*>\s*<h3>([\s\S]*?)<\/h3>/g)].map(([, heading]) => plain(heading));
  if (mode === 'github' && !boxes.some(heading => STATES.includes(heading))) fail(`the report has no pending review box headed by one of the Pending Review States: ${STATES.join(', ')}`);
}

module.exports = { checkReportRules, marker };
