#!/usr/bin/env node
/**
 * The Phase 5 coverage check of /fix-review: every tracker row ends Fixed, Skipped with a
 * reason, or Blocked with what failed; a Blocker is never skipped for a reason other than its
 * citation not holding; every fix names its test. Prints the Summary table of the report.
 *
 * Usage: node check-progress.js <review-progress.md>
 * Exit: 0 every row is resolved, 1 a FAIL (each names its row), 64 usage.
 */

const fs = require('fs');
const { parseRows } = require('./tracker');
const { PREFIXES: SEVERITIES } = require('../../review/scripts/findings-format');
const BLOCKER_SKIP = /citation does not hold|code no longer exists|superseded by/i;

function rowProblem({ severity, status }) {
  if (/^\[ \]/.test(status)) return 'still Pending';
  if (/^\[\?\]/.test(status)) return 'waiting for the user: ask it in Questions, then resolve the row';
  if (/^\[-\]/.test(status) && !/^\[-\] Skipped: \S/.test(status)) return 'skipped without a reason: "[-] Skipped: <reason>"';
  if (/^\[!\]/.test(status) && !/^\[!\] Blocked: \S/.test(status)) return 'blocked without what failed: "[!] Blocked: <what failed>"';
  if (severity === '[Blocker]' && /^\[-\]/.test(status) && !BLOCKER_SKIP.test(status)) return 'a [Blocker] is fixed or [!] Blocked; it is skipped only when its citation does not hold';
  if (/^\[x\] Fixed/.test(status) && !/Test: \S|\(no test: \S/.test(status)) return 'fixed with no test: add "- Test: <file:line>" or "(no test: <reason>)"';
  if (!/^\[[x!-]\]/.test(status)) return `unknown status "${status}"`;
  return '';
}

function summary(rows) {
  const count = (list, pattern) => list.filter(row => pattern.test(row.status)).length;
  const line = (name, list) => `| ${name.padEnd(13)} | ${[list.length, count(list, /^\[x\]/), count(list, /^\[-\]/), count(list, /^\[!\]/), count(list, /Test: \S/)].map(n => String(n).padEnd(5)).join(' | ')} |`;
  return ['| Severity      | Total | Fixed | Skipped | Blocked | Tests Added |', '| ------------- | ----- | ----- | ------- | ------- | ----------- |',
    ...SEVERITIES.map(severity => line(severity.slice(1, -1), rows.filter(row => row.severity === severity))), line('Total', rows)].join('\n');
}

function main([file]) {
  if (!file || !fs.existsSync(file)) {
    console.error('Usage: check-progress.js <review-progress.md>');
    process.exit(64);
  }
  const rows = parseRows(fs.readFileSync(file, 'utf8'));
  const fails = rows.map(row => [row, rowProblem(row)]).filter(([, problem]) => problem);
  fails.forEach(([row, problem]) => console.log(`FAIL row ${row.number}: ${problem}`));
  console.log(summary(rows));
  console.log(fails.length ? `Progress check: ${fails.length} FAIL` : 'Progress check: PASS');
  process.exit(fails.length ? 1 : 0);
}

main(process.argv.slice(2));
