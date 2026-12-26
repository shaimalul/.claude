#!/usr/bin/env node
/**
 * Phase 8 of /implement-phase: sets a phase's Status in the plan README's Phase Index. A
 * Partial phase also gets `Phase N re-run: start <sha>, baseline <file>` under the table,
 * which start-phase.js reads on the re-run; any other status removes that line.
 *
 * Usage: node set-phase-status.js <ai_plans/slug/NN-phase.md> <status> [--start=<sha> --baseline=<file>]
 *   status: Pending, Done, Partial, Blocked, or "Done (accepted: <the [!] Blocked IDs>)"
 * Exit: 0 written, 1 the phase is not in the Phase Index, 64 usage.
 */

const fs = require('fs');
const path = require('path');
const { INDEX_COLUMNS, numberOf } = require('../../plan-to-docs/scripts/plan-doc');

const STATUS = /^(?:Pending|Done|Partial|Blocked|Done \(accepted: [^)]+\))$/;
const arg = (argv, name) => argv.find(item => item.startsWith(`--${name}=`))?.slice(name.length + 3);
const usage = () => {
  console.error('Usage: set-phase-status.js <phase.md> <Pending|Done|Partial|Blocked|"Done (accepted: ...)"> [--start=<sha> --baseline=<file>]');
  process.exit(64);
};

function setStatus(readme, number, status, rerun) {
  const lines = readme.split('\n').filter(line => !new RegExp(`^Phase ${number} re-run: `).test(line));
  const at = lines.findIndex(line => new RegExp(`^\\| *${number} *\\|`).test(line));
  if (at === -1) return null;
  const cells = lines[at].split('|');
  cells[INDEX_COLUMNS.indexOf('Status') + 1] = ` ${status} `;
  lines[at] = cells.join('|');
  if (rerun) {
    let end = at;
    while (/^\|/.test(lines[end + 1] ?? '')) end += 1;
    lines.splice(end + 1, 0, '', `Phase ${number} re-run: start ${rerun.start}, baseline ${rerun.baseline}`);
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n');
}

function main([file, status, ...rest]) {
  if (!file || !fs.existsSync(file) || !STATUS.test(status ?? '')) usage();
  const rerun = status === 'Partial' ? { start: arg(rest, 'start'), baseline: arg(rest, 'baseline') } : null;
  if (rerun && (!rerun.start || !rerun.baseline)) usage();
  const readme = path.join(path.dirname(file), 'README.md');
  const updated = fs.existsSync(readme) ? setStatus(fs.readFileSync(readme, 'utf8'), numberOf(file), status, rerun) : null;
  if (!updated) {
    console.log(`Phase ${numberOf(file)} is not in ${readme}'s Phase Index`);
    process.exit(1);
  }
  fs.writeFileSync(readme, updated);
  console.log(`Phase ${numberOf(file)}: ${status}`);
}

main(process.argv.slice(2));
