/**
 * The files the end-of-turn scope check follows besides the lint's own: a
 * package.json, the tooling files a feature rarely needs to touch, and plan
 * files. Also which shell commands change a package.json's dependencies.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { findUp } = require('../lib/find-up');
const { statementsOf, wordsOf } = require('../lib/shell-statements');

const TOOLING = [
  /^(?:vitest|vite|jest|webpack|rollup|babel|eslint|prettier|playwright|cypress|next|tailwind|postcss|stylelint|commitlint|lint-staged|tsup)\.config\.[cm]?[jt]s$/,
  /^tsconfig(?:\.[\w-]+)?\.json$/,
  /^\.(?:eslintrc|prettierrc|babelrc|stylelintrc|lintstagedrc)(?:\.\w+)?$/,
  /^\.(?:gitignore|npmrc|nvmrc|node-version|editorconfig|dockerignore)$/,
  /^(?:Dockerfile|docker-compose\.ya?ml|compose\.ya?ml|Makefile)$/,
];
const WORKFLOW = /\/\.github\/workflows\/[^/]+\.ya?ml$/;
const PLAN = /\/ai_plans\/.+\.md$/;

const isPackageJson = file => path.basename(file) === 'package.json';
const isToolingFile = file => TOOLING.some(pattern => pattern.test(path.basename(file))) || WORKFLOW.test(path.resolve(file));
const isPlanFile = file => PLAN.test(path.resolve(file));
const isScopeFile = file => isPackageJson(file) || isToolingFile(file) || isPlanFile(file);

const isUnder = (folder, file) => !path.relative(folder, file).startsWith('..');
const TEMP_FOLDERS = [...new Set([os.tmpdir(), '/tmp'].flatMap(folder => (fs.existsSync(folder) ? [folder, fs.realpathSync(folder)] : [])))];

/** Whether a file is the agent's own scratch work: in a temp folder, outside the folder the session works in */
const isScratch = (file, cwd) => TEMP_FOLDERS.some(folder => isUnder(folder, file)) && ![cwd, fs.realpathSync(cwd)].some(folder => isUnder(folder, file));

const MANAGERS = new Set(['npm', 'pnpm', 'yarn', 'bun']);
const DEPENDENCY_VERBS = /^(?:install|i|add|remove|rm|uninstall|un|update|up|upgrade|pkg|link|unlink)$/;

/** The package.json a command run from `cwd` may change through its package manager, or null */
function manifestChangedBy(command, cwd) {
  const changes = statementsOf(command).flat().map(wordsOf).some(([program, verb]) => MANAGERS.has(program) && DEPENDENCY_VERBS.test(verb || ''));
  const found = changes && findUp(cwd, ['package.json']);
  return found ? path.join(found.dir, found.name) : null;
}

module.exports = { isScopeFile, isPackageJson, isToolingFile, isPlanFile, isScratch, manifestChangedBy };
