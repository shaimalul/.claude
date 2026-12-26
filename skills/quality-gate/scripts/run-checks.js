#!/usr/bin/env node
/**
 * Post-Implementation Verification of CLAUDE.md, as one command: runs, in order, the
 * project's test, type check, lint, and build (skipping a step it has no script or config
 * for), then the config's lint CLI on what changed since the start point. Never masks a failure.
 * The checks that only read the code run side by side; the build runs after them, since it writes
 * output. The report keeps the order above.
 *
 * Usage: node run-checks.js [--start=<sha>] [--save=<file>] [--baseline=<file>]
 *   --save      write each check's result and failure IDs (failure-ids.js) to <file>: the BASELINE
 *   --baseline  compare with a saved baseline: a failure whose ID is in it is pre-existing
 * Exit: 0 no failure (with --baseline: no new failure), 1 otherwise.
 */

const fs = require('fs');
const path = require('path');
const { runProcess } = require('../../../scripts/lint/run-process');
const { failureIds } = require('./failure-ids');

const LINT_CLI = path.join(__dirname, '..', '..', '..', 'scripts', 'lint', 'cli.js');
const arg = (argv, name) => argv.find(item => item.startsWith(`--${name}=`))?.split('=').slice(1).join('=');

/** [name, command] for every step this project has, in the CLAUDE.md order */
function checksFor(cwd, start) {
  const pkgFile = path.join(cwd, 'package.json');
  const scripts = fs.existsSync(pkgFile) ? JSON.parse(fs.readFileSync(pkgFile, 'utf8')).scripts ?? {} : {};
  return [
    ['test', scripts.test && 'npm test --silent'],
    ['typecheck', fs.existsSync(path.join(cwd, 'tsconfig.json')) && 'npx tsc --noEmit'],
    ['lint', scripts.lint && 'npm run lint --silent'],
    ['build', scripts.build && 'npm run build --silent'],
    ['lint-cli', start && `node ${LINT_CLI} --changed=${start}`],
  ];
}

// The build writes output, so it waits for the checks that read the code
const WRITES = new Set(['build']);

async function run(name, command, cwd) {
  const result = await runProcess('/bin/sh', ['-c', command], { cwd });
  const output = `${result.stdout ?? ''}\n${result.stderr ?? ''}`;
  const ids = result.status === 0 ? [] : failureIds(name, output);
  return { name, command, exit: result.status, ids: result.status === 0 || ids.length ? ids : [`${name} failed (exit ${result.status})`], output };
}

function stateOf(ids, fresh, baseline) {
  if (!ids.length) return 'PASS';
  return fresh.length || !baseline ? 'FAIL' : 'PRE-EXISTING';
}

function report(results, baseline) {
  const known = new Map((baseline?.checks ?? []).map(check => [check.name, new Set(check.ids)]));
  let failed = false;
  results.forEach(({ name, command, exit, ids, output }) => {
    if (exit === null) return console.log(`SKIP ${name}: no script or config`);
    const fresh = ids.filter(id => !known.get(name)?.has(id));
    const state = stateOf(ids, fresh, baseline);
    console.log(`${state} ${name}: ${command}${ids.length ? ` (${ids.length} failure(s), ${ids.length - fresh.length} pre-existing)` : ''}`);
    if (baseline) fresh.forEach(id => console.log(`  NEW ${name}: ${id}`));
    if (state === 'FAIL') console.log(output.trim().split('\n').slice(-30).map(line => `    ${line}`).join('\n'));
    failed ||= state === 'FAIL';
    return state;
  });
  return failed;
}

/** Every check's result, in checksFor order */
async function runChecks(checks, cwd) {
  const start = ([name, command]) => (command ? run(name, command, cwd) : Promise.resolve({ name, exit: null, ids: [] }));
  const reads = await Promise.all(checks.filter(([name]) => !WRITES.has(name)).map(start));
  const writes = [];
  for (const check of checks.filter(([name]) => WRITES.has(name))) writes.push(await start(check));
  const byName = new Map([...reads, ...writes].map(result => [result.name, result]));
  return checks.map(([name]) => byName.get(name));
}

async function main(argv) {
  const cwd = process.cwd();
  const start = arg(argv, 'start');
  const results = await runChecks(checksFor(cwd, start), cwd);
  const save = arg(argv, 'save');
  if (save) fs.mkdirSync(path.dirname(path.resolve(save)), { recursive: true });
  if (save) fs.writeFileSync(save, `${JSON.stringify({ start: start ?? null, checks: results.filter(r => r.exit !== null).map(({ output, ...r }) => r) }, null, 2)}\n`);
  const baselineFile = arg(argv, 'baseline');
  const baseline = baselineFile ? JSON.parse(fs.readFileSync(baselineFile, 'utf8')) : null;
  process.exit(report(results, baseline) ? 1 : 0);
}

main(process.argv.slice(2));
