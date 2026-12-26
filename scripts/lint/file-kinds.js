/**
 * Which files the lint owns, and what kind each one is. Light on purpose: a
 * hook decides here, before it starts the linter, whether there is anything to lint.
 */

const fs = require('fs');
const path = require('path');
const { getConfigDir } = require('../lib/paths');
const { findUp } = require('../lib/find-up');

const CODE_FILE = /\.(?:[cm]?[jt]sx?)$/;
const TYPESCRIPT_FILE = /\.[cm]?tsx?$/;
const PYTHON_FILE = /\.py$/;
const SHELL_FILE = /\.(?:sh|bash)$/;
// File kinds checked by the text linters in file-rules/, by path inside the project
const TEXT_KINDS = [
  ['css', /\.(?:css|scss|sass|less)$/],
  ['dockerfile', /(?:^|\/)(?:Dockerfile|Containerfile)(?:\.(?!(?:md|j2|jinja2?|tmpl|tpl|txt|bak|orig|fixture)$)[\w-]+)?$|\.Dockerfile$/],
  ['workflow', /^\.github\/workflows\/[^/]+\.ya?ml$/],
  ['packagejson', /(?:^|\/)package\.json$/],
  // Any other YAML: the linter checks only documents with apiVersion and kind (Kubernetes manifests)
  ['kubernetes', /\.ya?ml$/],
  ['terraform', /\.tf$|(?:^|\/)backend-config\/[^/]+\.(?:conf|hcl|tfvars)$/],
  ['shell', SHELL_FILE],
  ['python', PYTHON_FILE],
];
const SKIPPED = /(?:^|\/)(?:node_modules|dist|build|coverage|out|\.next|\.nuxt|vendor|generated|__generated__|\.git)\/|\.min\.js$|\.generated\.|\.d\.ts$/;
const AGENT_MARKDOWN = /^(?:agents|skills|rules)\/.+\.md$|^(?:README|CLAUDE)\.md$/;
// Globs relative to the project root (ESLint `files` and isTestFile)
const TEST_GLOBS = [
  '**/*.{test,spec,cy}.*', '**/__tests__/**', '**/test/**', '**/tests/**',
  '**/cypress/**', '**/e2e/**', '**/playwright/**', '**/*.setup.*', '**/setupTests.*',
];

const posix = value => value.replace(/\\/g, '/');

const projectOf = file => findUp(path.dirname(path.resolve(file)), ['package.json', '.git'])?.dir;

/** The folder a file's project starts at: the nearest package.json or git root, else its own folder */
const projectRootOf = file => projectOf(file) || path.dirname(path.resolve(file));

/** Whether a file belongs to a project; a script in a temp folder does not */
const isInProject = file => Boolean(projectOf(file));

// The checkout this linter runs from: `~/.claude`, or a clone on a CI runner, where the home folder holds no config
const OWN_CHECKOUT = path.resolve(__dirname, '..', '..');
const configRoots = () => (process.env.AGENT_CONFIG_DIR ? [getConfigDir()] : [OWN_CHECKOUT, getConfigDir()]);

/** Path relative to the config repo, or null when the file is outside it */
function configRelative(file) {
  const inside = configRoots()
    .map(root => path.relative(root, path.resolve(file)))
    .find(relative => !relative.startsWith('..') && !path.isAbsolute(relative));
  return inside === undefined ? null : posix(inside);
}

/** Whether a config file sits in a vendored folder: one with its own LICENSE, below a skill */
function isVendored(relative) {
  const parts = relative.split('/');
  for (let depth = parts.length - 1; depth > 2; depth -= 1) {
    if (fs.existsSync(path.join(configRoots()[0], ...parts.slice(0, depth), 'LICENSE'))) return true;
  }
  return false;
}

/** Which linter owns a file: 'code', 'markdown', a TEXT_KINDS name, or null when none does */
function kindOf(file) {
  const inProject = posix(path.relative(projectRootOf(file), path.resolve(file)));
  if (SKIPPED.test(inProject)) return null;
  const relative = configRelative(file);
  if (relative && isVendored(relative)) return null;
  if (CODE_FILE.test(inProject)) return 'code';
  const textKind = TEXT_KINDS.find(([, pattern]) => pattern.test(inProject));
  if (textKind) return textKind[0];
  return relative && AGENT_MARKDOWN.test(relative) ? 'markdown' : null;
}

const isTestFile = file => {
  const inProject = posix(path.relative(projectRootOf(file), path.resolve(file)));
  return TEST_GLOBS.some(glob => path.matchesGlob(inProject, glob));
};

module.exports = { kindOf, isTestFile, isVendored, isInProject, projectRootOf, configRelative, CODE_FILE, TYPESCRIPT_FILE, PYTHON_FILE, SHELL_FILE, TEST_GLOBS };
