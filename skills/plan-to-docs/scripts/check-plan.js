#!/usr/bin/env node
/**
 * Checks a plan folder /plan-to-docs wrote against its templates: every phase has every
 * template section and a Verification that runs the lint CLI, blockers are earlier phases
 * and agree with the README Phase Index, each test sits at an agreed seam, every file to edit
 * exists or comes from an earlier phase, every phase is in the index, the README records its
 * goldfish review, and the plan has 3 to 8 phases.
 *
 * Usage: node check-plan.js <ai_plans/task-slug>, run from the project root
 * Exit: 0 pass, 1 a FAIL (each says what to fix), 64 usage.
 */

const fs = require('fs');
const path = require('path');
const { PHASE_SECTIONS, parsePhase, parseIndex, phaseFiles, numberOf } = require('./plan-doc');
const { planProblem } = require('../../../scripts/lint/plan-check');

const PHASES = { min: 3, max: 8 };
const REVIEWED = /^Reviewed: \d{4}-\d{2}-\d{2}\./m;
const firstCells = table => table.split('\n').filter(line => /^\|/.test(line)).slice(2).map(line => line.split('|')[1].trim());
/** The paths a "Files to Add" or "Files to Edit" list names: "- `src/a.ts` - why" gives src/a.ts; "- None" gives nothing */
const listedPaths = list => [...(list ?? '').matchAll(/^- `?([^\s`]+)`?/gm)].map(([, file]) => file).filter(file => /[./]/.test(file));
const words = text => text.toLowerCase().replace(/[`()[\],.]/g, ' ').split(/\s+/).filter(Boolean);
/** A test label names a seam when each of its words is in that seam's name: "Real build" is at "Real `vite build`" */
const atSeam = (label, seams) => seams.some(seam => words(label).every(word => words(seam).includes(word)));

function checkPhase(file, text, row, fail, added) {
  const phase = parsePhase(text);
  if (phase.number !== numberOf(file)) fail(`${file}: the heading is not "# Phase ${numberOf(file)}: <title>"`);
  PHASE_SECTIONS.filter(name => !(name in phase.sections)).forEach(name => fail(`${file}: no "## ${name}" section (Phase Document Template)`));
  const verification = planProblem(text);
  if (verification) fail(`${file}: ${verification}`);
  (phase.blockedBy ?? []).filter(n => n >= phase.number).forEach(n => fail(`${file}: blocked by phase ${n}, which is not an earlier phase`));
  if (row && phase.blockedBy && row.blockedBy.join() !== phase.blockedBy.join()) {
    fail(`${file}: the Phase Index says blocked by ${row.blockedBy.join(', ') || 'None'}, the phase says ${phase.blockedBy.join(', ') || 'None'}`);
  }
  const seams = firstCells(phase.sections['Seams Under Test'] ?? '');
  [...(phase.sections.Tests ?? '').matchAll(/^- \[ \] ([^:]+):/gm)].map(([, seam]) => seam.trim())
    .filter(seam => !atSeam(seam, seams)).forEach(seam => fail(`${file}: the test "${seam}" is not at a seam in Seams Under Test (${seams.join(', ')})`));
  if (!/^- /m.test(phase.sections['Done When'] ?? '')) fail(`${file}: Done When lists no criterion`);
  listedPaths(phase.sections['Files to Edit']).filter(edited => !added.has(edited) && !fs.existsSync(edited))
    .forEach(edited => fail(`${file}: Files to Edit names ${edited}, which does not exist and no earlier phase adds (path from the project root)`));
  listedPaths(phase.sections['Files to Add']).forEach(newFile => added.add(newFile));
}

function main([dir]) {
  if (!dir || !fs.existsSync(path.join(dir, 'README.md'))) {
    console.error('Usage: check-plan.js <ai_plans/task-slug> (the folder holds README.md)');
    process.exit(64);
  }
  const fails = [];
  const fail = message => fails.push(message);
  const readme = fs.readFileSync(path.join(dir, 'README.md'), 'utf8');
  if (!/^## Decisions Locked$/m.test(readme)) fail('README.md has no "## Decisions Locked" section');
  const goldfish = (readme.split(/^## Goldfish Review$/m)[1] ?? '').split(/^## /m)[0];
  if (!REVIEWED.test(goldfish)) fail('README.md: no "Reviewed: YYYY-MM-DD." line under "## Goldfish Review" (plan-base Goldfish Review)');
  const { rows } = parseIndex(readme);
  const files = phaseFiles(dir);
  const added = new Set();
  if (files.length < PHASES.min || files.length > PHASES.max) fail(`the plan has ${files.length} phases: plan ${PHASES.min} to ${PHASES.max}, each one fresh context window (fewer: use /plan-task)`);
  rows.filter(row => !files.includes(row.file)).forEach(row => fail(`README.md: the Phase Index links ${row.file}, which does not exist`));
  files.forEach(file => {
    const row = rows.find(candidate => candidate.file === file);
    if (!row) fail(`${file}: not in the README Phase Index`);
    checkPhase(file, fs.readFileSync(path.join(dir, file), 'utf8'), row, fail, added);
  });
  fails.forEach(message => console.log(`FAIL ${message}`));
  console.log(fails.length ? `Plan check: ${fails.length} FAIL` : 'Plan check: PASS');
  process.exit(fails.length ? 1 : 0);
}

main(process.argv.slice(2));
