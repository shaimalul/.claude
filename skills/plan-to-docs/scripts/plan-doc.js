/**
 * Reads the documents /plan-to-docs writes: a phase document and the plan README's Phase
 * Index. The required phase sections and index columns come from the templates in
 * plan-to-docs SKILL.md, their single source.
 */

const fs = require('fs');
const path = require('path');

const SKILL = fs.readFileSync(path.join(__dirname, '..', 'SKILL.md'), 'utf8');
const templateOf = heading => {
  const after = SKILL.split(`### ${heading}`)[1] ?? '';
  return /(`{3,4})markdown\n([\s\S]*?)\n\1/.exec(after)?.[2] ?? '';
};
const PHASE_SECTIONS = [...templateOf('Phase Document Template').matchAll(/^## (.+)$/gm)].map(([, name]) => name.trim());
const INDEX_COLUMNS = /^\| (#.*)\|$/m.exec(templateOf('Generate README.md'))[1].split('|').map(cell => cell.trim());

const numberOf = file => Number(/^(\d+)-/.exec(path.basename(file))?.[1] ?? NaN);
const numbersIn = text => (/none/i.test(text) ? [] : [...String(text).matchAll(/\d+/g)].map(([n]) => Number(n)));

/** { number, title, sections: { name: body }, blockedBy: [n] } */
function parsePhase(text) {
  const heading = /^# Phase (\d+): (.+)$/m.exec(text);
  const sections = {};
  text.split(/^## /m).slice(1).forEach(chunk => {
    const [name, ...body] = chunk.split('\n');
    sections[name.trim()] = body.join('\n').trim();
  });
  const blocked = /^- Blocked by: (.*)$/m.exec(sections.Dependencies ?? '');
  return { number: heading ? Number(heading[1]) : NaN, title: heading?.[2].trim() ?? '', sections, blockedBy: blocked ? numbersIn(blocked[1]) : null };
}

/** The Phase Index rows: { number, file, blockedBy, status }, and the re-run lines under it */
function parseIndex(readme) {
  const index = (readme.split(/^## Phase Index$/m)[1] ?? '').split(/^## /m)[0];
  const rows = index.split('\n').filter(line => /^\| *\d+ *\|/.test(line)).map(line => {
    const cells = line.split('|').slice(1, -1).map(cell => cell.trim());
    const cell = name => cells[INDEX_COLUMNS.indexOf(name)] ?? '';
    return { number: Number(cell('#')), file: /\(([^)]+)\)/.exec(cell('File'))?.[1] ?? cell('File'), blockedBy: numbersIn(cell('Blocked by')), status: cell('Status') };
  });
  const reruns = Object.fromEntries([...index.matchAll(/^Phase (\d+) re-run: start (\w+), baseline (.+)$/gm)].map(([, n, start, baseline]) => [Number(n), { start, baseline: baseline.trim() }]));
  return { rows, reruns, hasStatus: INDEX_COLUMNS.includes('Status') && /\| *Status *\|/.test(index) };
}

const phaseFiles = dir => fs.readdirSync(dir).filter(name => /^\d+-.+\.md$/.test(name)).sort((a, b) => numberOf(a) - numberOf(b));

module.exports = { PHASE_SECTIONS, INDEX_COLUMNS, parsePhase, parseIndex, phaseFiles, numberOf };
