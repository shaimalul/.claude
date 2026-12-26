#!/usr/bin/env node
/**
 * Find skills that state the same content twice: every pair of SKILL.md files sharing
 * 12 or more substantive lines (over 30 characters, trimmed). Such a pair needs a base
 * or primitive that owns the shared content (config-authoring Skill Bases and Primitives).
 *
 *   node duplication-audit.js [config-root]   prints `<n> shared lines: <a> <-> <b>`; exit 1 on a pair
 */

const fs = require('fs');
const path = require('path');

const THRESHOLD = 12;
const MIN_LENGTH = 30;

function skillLines(root) {
  const skillsDir = path.join(root, 'skills');
  return fs.readdirSync(skillsDir).sort()
    .map(name => ({ name, file: path.join(skillsDir, name, 'SKILL.md') }))
    .filter(({ file }) => fs.existsSync(file))
    .map(({ name, file }) => ({ name, lines: new Set(fs.readFileSync(file, 'utf8').split('\n').map(line => line.trim()).filter(line => line.length > MIN_LENGTH)) }));
}

function main([root = path.join(__dirname, '..', '..', '..')]) {
  const skills = skillLines(path.resolve(root));
  const pairs = skills.flatMap((a, index) => skills.slice(index + 1).map(b => ({ a: a.name, b: b.name, count: [...a.lines].filter(line => b.lines.has(line)).length })));
  const over = pairs.filter(({ count }) => count >= THRESHOLD);
  over.forEach(({ a, b, count }) => console.log(`${count} shared lines: ${a} <-> ${b}`));
  return over.length > 0 ? 1 : 0;
}

process.exitCode = main(process.argv.slice(2));
