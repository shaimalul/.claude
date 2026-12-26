/**
 * Lint one file's text with the rules this config enforces: ESLint for code,
 * the Markdown rules for the agent-read files of the config repo. ESLint runs
 * from the file's project root, so the exception globs match inside the
 * project and never on the folders above it.
 */

const path = require('path');
const { ESLint } = require('eslint');
const { buildConfig } = require('./config');
const { lintMarkdown } = require('./md-rules');
const { withHint } = require('./hints');
const { kindOf, projectRootOf, configRelative } = require('./file-kinds');
const { dependsOn } = require('./project-deps');
const { lintCss } = require('./file-rules/css');
const { lintDockerfile } = require('./file-rules/dockerfile');
const { lintWorkflow } = require('./file-rules/workflow');
const { lintTerraform } = require('./file-rules/terraform');
const { lintShell } = require('./file-rules/shell');
const { lintPython } = require('./file-rules/python');
const { lintKubernetes } = require('./file-rules/kubernetes');
const { lintPackageJson } = require('./file-rules/package-json');
const { lintCompetingLibs } = require('./file-rules/package-coherence');

const TEXT_LINTERS = {
  markdown: (file, text) => lintMarkdown(configRelative(file), text),
  css: (file, text) => lintCss(text),
  dockerfile: lintDockerfile,
  workflow: (file, text) => lintWorkflow(text, file),
  terraform: lintTerraform,
  shell: (file, text) => lintShell(text),
  python: (file, text) => lintPython(text),
  kubernetes: (file, text) => lintKubernetes(text),
  packagejson: (file, text) => [...lintPackageJson(text), ...lintCompetingLibs(text)],
};

const engines = new Map();
function engineFor(root) {
  const overrideConfig = () => buildConfig(name => dependsOn(root, name));
  if (!engines.has(root)) engines.set(root, new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: overrideConfig(), ignore: false }));
  return engines.get(root);
}

const toProblem = message => ({ ruleId: message.ruleId || 'parse', line: message.line ?? 1, column: message.column ?? 1, message: message.message });

/** Problems in `text` as the content of `filePath`; [] for a file no linter owns */
async function lintText(filePath, text) {
  const kind = kindOf(filePath);
  if (TEXT_LINTERS[kind]) return TEXT_LINTERS[kind](path.resolve(filePath), text);
  if (kind !== 'code') return [];
  const [result] = await engineFor(projectRootOf(filePath)).lintText(text, { filePath: path.resolve(filePath) });
  return result.messages.filter(message => message.ruleId || message.fatal).map(toProblem).map(withHint);
}

module.exports = { lintText };
