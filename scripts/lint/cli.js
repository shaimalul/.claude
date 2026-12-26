#!/usr/bin/env node
/**
 * Lint files with the rules this config enforces.
 *
 *   node ~/.claude/scripts/lint/cli.js <file|dir>...      every problem in those files
 *   node ~/.claude/scripts/lint/cli.js --changed[=<base>] problems the branch added since <base> (default HEAD)
 *   add --json for machine output
 *
 * Exit 1 when any problem is reported.
 */

const fs = require('fs');
const path = require('path');
const { lintText } = require('./engine');
const { kindOf } = require('./file-kinds');
const { addedSince } = require('./session-check');
const { repoRoot, changedFiles, textAt, baseOf, isRevision } = require('./git-files');

/** Every file under the given paths that a linter owns */
function collect(targets) {
  const files = [];
  const walk = target => {
    const stat = fs.statSync(target);
    if (!stat.isDirectory()) return files.push(target);
    fs.readdirSync(target)
      .filter(name => !['node_modules', '.git'].includes(name))
      .forEach(name => walk(path.join(target, name)));
  };
  targets.map(target => path.resolve(target)).forEach(walk);
  return files.filter(kindOf);
}

async function problemsOf(file, base, root) {
  const text = fs.readFileSync(file, 'utf8');
  if (base) return addedSince(file, text, textAt(root, base, file));
  return (await lintText(file, text)).map(problem => ({ file, ...problem }));
}

function parseArgs(argv) {
  const changed = argv.find(arg => arg.startsWith('--changed'));
  return {
    json: argv.includes('--json'),
    base: changed ? changed.split('=')[1] || 'HEAD' : null,
    targets: argv.filter(arg => !arg.startsWith('--')),
  };
}

async function main() {
  const { json, base: wanted, targets } = parseArgs(process.argv.slice(2));
  const root = wanted ? repoRoot(process.cwd()) : null;
  if (wanted && !root) throw new Error('--changed needs a git repository');
  const base = wanted && baseOf(root, wanted);
  if (base && !isRevision(root, base)) throw new Error(`--changed=${base} is not a git revision`);
  const files = base ? changedFiles(root, base).filter(kindOf) : collect(targets.length ? targets : ['.']);
  const report = [];
  for (const file of files) {
    report.push(...(await problemsOf(file, base, root)));
  }
  if (json) process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  else report.forEach(({ file, line, ruleId, message }) => console.log(`${path.relative(process.cwd(), file)}:${line} ${ruleId} ${message}`));
  if (!json) console.log(`${report.length} problem(s) in ${files.length} file(s)`);
  process.exitCode = report.length ? 1 : 0;
}

main().catch(error => {
  console.error(`lint: ${error.message}`);
  process.exitCode = 2;
});
