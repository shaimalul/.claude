/**
 * The progress tracker /fix-review keeps in the review's assets folder: one row per finding,
 * `| # | Severity | File | Finding | Status |`, written by start-fix.js and checked by
 * check-progress.js.
 */

const HEADER = ['| #   | Severity | File | Finding | Status |', '| --- | -------- | ---- | ------- | ------ |'];
const PENDING = '[ ] Pending';

const toRow = (finding, index) => `| ${index + 1} | ${finding.severity} | ${finding.where} | ${finding.summary.replace(/\|/g, '\\|')} | ${PENDING} |`;

/** The tracker rows: { number, severity, where, summary, status } */
const parseRows = text => text.split('\n').filter(line => /^\| *\d+ *\|/.test(line)).map(line => {
  const [number, severity, where, summary, status] = line.split(/(?<!\\)\|/).slice(1, -1).map(cell => cell.trim());
  return { number: Number(number), severity, where, summary, status };
});

module.exports = { HEADER, PENDING, toRow, parseRows };
