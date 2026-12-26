/**
 * ADR file shape from ADR-FORMAT.md: `NNNN-slug.md`, one number per decision,
 * one h1 title, and a status (frontmatter or a `Status:` line) from the format's list.
 */

const fs = require('fs');
const path = require('path');

const NAME = /^(\d{4})-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const STATUS = /^(?:proposed|accepted|deprecated|superseded by\b.*\d+.*)$/i;
const STATUS_LINE = /^status:\s*(.+?)\s*$/i;
const SKIPPED = /^readme\.md$|template/i;

/** The ADR files of one folder, sorted, README and templates left out */
const adrFiles = folder => (fs.existsSync(folder) ? fs.readdirSync(folder) : [])
  .filter(name => name.toLowerCase().endsWith('.md') && !SKIPPED.test(name))
  .sort();

function contentProblems(lines) {
  const problems = [];
  const titles = lines.filter(line => /^# \S/.test(line)).length;
  if (titles !== 1) problems.push({ id: 'dm/adr-title', line: 1, message: `Found ${titles} h1 titles. Start the ADR with one "# <short title of the decision>".` });
  const statusLine = lines.findIndex(line => STATUS_LINE.test(line));
  const status = statusLine >= 0 ? STATUS_LINE.exec(lines[statusLine])[1] : null;
  // A note in brackets after the status ("Accepted (rollout pending)") is commentary, not another status
  if (status && !STATUS.test(status.replace(/\s*\(.*\)$/, ''))) {
    problems.push({ id: 'dm/adr-status', line: statusLine + 1, message: `Status "${status}" is not one of: proposed, accepted, deprecated, superseded by ADR-NNNN.` });
  }
  return problems;
}

/** Problems of every ADR in one folder, each `{ id, file, line, message }` */
function adrProblems(folder) {
  const seen = new Set();
  return adrFiles(folder).flatMap(name => {
    const file = path.join(folder, name);
    const number = NAME.exec(name)?.[1];
    const problems = contentProblems(fs.readFileSync(file, 'utf8').split('\n'));
    if (!number) problems.push({ id: 'dm/adr-name', line: 1, message: 'Name ADR files NNNN-slug.md (four digits, lowercase kebab slug).' });
    else if (seen.has(number)) problems.push({ id: 'dm/adr-number', line: 1, message: `Number ${number} is already taken in this folder. Take the next free one (--next-adr).` });
    if (number) seen.add(number);
    return problems.map(problem => ({ ...problem, file }));
  });
}

/** The path prefix of the next ADR in a folder: <folder>/NNNN- */
function nextAdr(folder) {
  const numbers = adrFiles(folder).map(name => Number(NAME.exec(name)?.[1] ?? 0));
  const next = String(Math.max(0, ...numbers) + 1).padStart(4, '0');
  return path.join(folder, `${next}-`);
}

module.exports = { adrProblems, nextAdr };
