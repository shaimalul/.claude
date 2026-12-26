#!/usr/bin/env node
/**
 * Phase 6 of /implement-phase: every line of a later phase document that names a file this
 * phase changed (since its start point, new files included), so the cascade update starts
 * from a list instead of a read-through. Interfaces and dependencies still need reading.
 *
 * Usage: node cascade-refs.js <ai_plans/slug/NN-phase.md> <start point>
 * Prints `<later phase file>:<line>: <text>` per hit. Exit: 0, 64 usage.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { phaseFiles, numberOf } = require('../../plan-to-docs/scripts/plan-doc');

const CHANGED = path.join(__dirname, '..', '..', 'quality-gate', 'scripts', 'changed-files.sh');

function main([file, start]) {
  if (!file || !start || !fs.existsSync(file)) {
    console.error('Usage: cascade-refs.js <ai_plans/slug/NN-phase.md> <start point>');
    process.exit(64);
  }
  const dir = path.dirname(file);
  const changed = spawnSync('bash', [CHANGED, start], { encoding: 'utf8' }).stdout.split('\n')
    .filter(changedFile => changedFile && !changedFile.startsWith(`${dir}/`));
  phaseFiles(dir).filter(name => numberOf(name) > numberOf(file)).forEach(name => {
    fs.readFileSync(path.join(dir, name), 'utf8').split('\n').forEach((line, at) => {
      if (changed.some(changedFile => line.includes(changedFile))) console.log(`${path.join(dir, name)}:${at + 1}: ${line}`);
    });
  });
}

main(process.argv.slice(2));
