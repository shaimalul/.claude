/**
 * Dockerfile rules from docker-patterns: a slim base pinned by tag, a
 * two-stage build, a non-root runtime user, no credentials in ENV or ARG, and
 * a .dockerignore that keeps .env files out of the build context. The RUN-step
 * rules live in dockerfile-steps.js.
 */

const fs = require('fs');
const path = require('path');
const { problem } = require('./common');
const { findUp } = require('../../lib/find-up');
const { SECRET_NAME } = require('../../lib/secret-names');
const { stepProblems, devDependencyProblems, runtimeFrom } = require('./dockerfile-steps');

const LANGUAGE_IMAGES = new Set(['node', 'python', 'ruby', 'php', 'golang', 'openjdk', 'eclipse-temurin', 'debian']);
const SLIM_TAG = /slim|alpine|distroless|chainguard|minimal|nonroot/;
const BUILD_STEP = /\b(?:npm|pnpm|yarn)\s+(?:ci|install|run\s+build|build)\b|\bgo\s+build\b|\b(?:mvn|gradle)\b|\bpip\s+install\b/;

/** Instructions as { keyword, args, line }, continuation lines joined */
function instructions(text) {
  const result = [];
  let pending = null;
  text.split('\n').forEach((content, index) => {
    const trimmed = content.trim();
    if (!pending && (!trimmed || trimmed.startsWith('#'))) return;
    pending ??= { line: index + 1, text: '' };
    pending.text += ` ${trimmed.replace(/\\$/, '')}`;
    if (trimmed.endsWith('\\')) return;
    const [, keyword = '', args = ''] = /^\s*(\S+)\s*(.*)$/.exec(pending.text) || [];
    result.push({ keyword: keyword.toUpperCase(), args, line: pending.line });
    pending = null;
  });
  return result;
}

/** Problems of one FROM; only the runtime (last) stage must be slim, since a builder never ships */
function baseProblems(from, stageNames, isRuntime) {
  const words = from.args.split(/\s+/).filter(word => !word.startsWith('--'));
  const image = words[0] || '';
  if (stageNames.has(image) || image === 'scratch' || image.includes('$')) return [];
  const [, name, tag = ''] = /^(.+?)(?::([^:@/]+))?(?:@.+)?$/.exec(image) || [];
  const problems = [];
  if ((!tag && !image.includes('@')) || tag === 'latest') problems.push(problem('docker/pinned-base', from.line, `Pin ${image} to a version tag (node:22-alpine).`));
  if (isRuntime && tag && LANGUAGE_IMAGES.has(path.basename(name)) && !SLIM_TAG.test(tag)) problems.push(problem('docker/slim-base', from.line, `${image} is a full image. Use a slim or alpine tag.`));
  return problems;
}

function stageProblems(list) {
  const froms = list.filter(item => item.keyword === 'FROM');
  const stageNames = new Set(froms.map(from => /\bAS\s+(\S+)/i.exec(from.args)?.[1]).filter(Boolean));
  const last = runtimeFrom(froms);
  const problems = froms.flatMap(from => baseProblems(from, stageNames, from === last));
  if (!last) return problems;
  const next = froms[froms.indexOf(last) + 1];
  const finalStage = list.slice(list.indexOf(last), next ? list.indexOf(next) : undefined);
  const user = finalStage.filter(item => item.keyword === 'USER').at(-1);
  const nonRootImage = /nonroot/.test(last.args);
  if (!nonRootImage && (!user || /^(?:root|0)(?::|$)/.test(user.args))) problems.push(problem('docker/non-root-user', last.line, 'The runtime stage runs as root. Add USER node (alpine) or create and switch to an app user.'));
  if (froms.length === 1 && list.some(item => item.keyword === 'RUN' && BUILD_STEP.test(item.args))) {
    problems.push(problem('docker/multi-stage', last.line, 'Install and build in a builder stage, then copy only what runs into a clean runtime stage.'));
  }
  return problems;
}

const secretProblems = list => list
  .filter(item => (item.keyword === 'ENV' || item.keyword === 'ARG') && SECRET_NAME.test(item.args.split(/[=\s]/)[0]))
  .map(item => problem('docker/no-secret-env', item.line, `${item.keyword} ${item.args.split(/[=\s]/)[0]} bakes a credential into the image. Use a BuildKit secret mount (RUN --mount=type=secret).`));

/** The .dockerignore of the build context: next to the Dockerfile, else up to the repo root (a monorepo builds from there) */
function dockerignoreProblems(file) {
  const repoRoot = findUp(path.dirname(file), ['.git'])?.dir;
  const found = findUp(path.dirname(file), ['.dockerignore'], repoRoot);
  const text = found ? fs.readFileSync(path.join(found.dir, found.name), 'utf8') : '';
  return /^\s*\.env/m.test(text) ? [] : [problem('docker/dockerignore', 1, 'Add a .dockerignore next to this Dockerfile that excludes .env* (and node_modules).')];
}

function lintDockerfile(file, text) {
  const list = instructions(text);
  return [...stageProblems(list), ...stepProblems(list), ...devDependencyProblems(list), ...secretProblems(list), ...dockerignoreProblems(file)].sort((a, b) => a.line - b.line);
}

module.exports = { lintDockerfile };
