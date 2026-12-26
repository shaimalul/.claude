/**
 * Run a project's own linters (project-linters.js) on the files a session
 * edited, and keep the errors on lines the session changed: an error on an
 * untouched line was already there. Binaries are looked up inside the project's
 * repo, then on PATH, run without the user's tokens in their environment, and
 * share the caller's time budget.
 */

const fs = require('fs');
const path = require('path');
const { runProcess } = require('./run-process');
const { changedLines } = require('./git-files');
const { LINTERS } = require('./project-linters');
const { findUp } = require('../lib/find-up');

const { SECRET_NAME } = require('../lib/secret-names');

const SECRET_ENV = new RegExp(`${SECRET_NAME.source}|_KEY$|^AWS_|^NPM_CONFIG_`, 'i');
const MIN_SLICE_MS = 5000;

// Lookups stop at the git root, else at the nearest package.json folder
const repoBound = dir => findUp(dir, ['.git'])?.dir || findUp(dir, ['package.json'])?.dir || dir;
const scrubbedEnv = () => Object.fromEntries(Object.entries(process.env).filter(([name]) => !SECRET_ENV.test(name)));

const isExecutable = file => {
  try {
    fs.accessSync(file, fs.constants.X_OK);
    return fs.statSync(file).isFile();
  } catch {
    return false;
  }
};

/**
 * The binary path, or null. A project tool (ESLint, tsc, ruff) comes from the project's
 * node_modules/.bin or .venv/bin, so its version is the project's; a system tool (ShellCheck)
 * comes from an absolute PATH entry only, so a repo cannot plant one.
 */
function findBinary(dir, linter) {
  if (linter.source !== 'system') {
    const local = findUp(dir, [path.join('node_modules', '.bin', linter.binary), path.join('.venv', 'bin', linter.binary)], repoBound(dir));
    if (local && isExecutable(path.join(local.dir, local.name))) return path.join(local.dir, local.name);
    if (linter.source === 'project') return null;
  }
  const folders = (process.env.PATH || '').split(path.delimiter).filter(folder => path.isAbsolute(folder) && !folder.startsWith(repoBound(dir)));
  return folders.map(folder => path.join(folder, linter.binary)).find(isExecutable) || null;
}

/** The folder a linter runs in for `file`: the folder of its config, or the repo root when it needs none */
function runDirOf(linter, file) {
  const start = path.dirname(file);
  if (!linter.configs) return repoBound(start);
  for (let dir = start; ; dir = path.dirname(dir)) {
    const found = findUp(dir, linter.configs, repoBound(start));
    if (!found) return null;
    if (!linter.accepts || linter.accepts(found.dir, found.name)) return found.dir;
    if (found.dir === repoBound(start)) return null;
    dir = found.dir;
  }
}

/** stdout of the linter, '' when it is not installed, null when the budget ran out */
async function runLinter(linter, dir, files, deadline) {
  const binary = findBinary(dir, linter);
  const remaining = deadline - Date.now();
  if (!binary) return '';
  if (remaining < MIN_SLICE_MS) return null;
  const run = await runProcess(binary, linter.args(files, dir), { cwd: dir, env: scrubbedEnv(), timeout: remaining });
  return run.error ? null : run.stdout || '';
}

/** Every (linter, folder, files) run the files need, in LINTERS order */
const runsFor = files => LINTERS.flatMap(linter => {
  const groups = new Map();
  files.filter(file => linter.files.test(file)).forEach(file => {
    const dir = runDirOf(linter, file);
    if (dir) groups.set(dir, [...(groups.get(dir) || []), file]);
  });
  return [...groups].map(([dir, group]) => ({ linter, dir, group }));
});

/** All runs at the same time: they only read the code, and ESLint and tsc are each slow on their own */
async function runAll(files, deadline) {
  const runs = runsFor(files);
  const outputs = await Promise.all(runs.map(({ linter, dir, group }) => runLinter(linter, dir, group, deadline)));
  return {
    problems: runs.flatMap(({ linter, dir }, index) => (outputs[index] === null ? [] : linter.parse(outputs[index], dir))),
    skipped: runs.filter((run, index) => outputs[index] === null).map(({ linter, dir }) => `${linter.name} in ${dir} did not finish within the time budget`),
  };
}

/**
 * Errors the project's linters report on the lines the session changed.
 * @param baselineOf file -> its text before the session (null for a new file)
 * @returns {{ problems: object[], skipped: string[] }}
 */
async function projectProblems(files, baselineOf, deadline) {
  const existing = files.filter(file => fs.existsSync(file) && LINTERS.some(linter => linter.files.test(file)));
  if (!existing.length) return { problems: [], skipped: [] };
  const touched = new Map(existing.map(file => [file, changedLines(baselineOf(file), fs.readFileSync(file, 'utf8'))]));
  const { problems, skipped } = await runAll(existing, deadline);
  const onChangedLines = problems.filter(problem => touched.has(problem.file) && (touched.get(problem.file) === null || touched.get(problem.file).has(problem.line)));
  return { problems: onChangedLines, skipped };
}

module.exports = { projectProblems, findBinary, runDirOf, scrubbedEnv };
