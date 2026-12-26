/**
 * Dockerfile RUN-step rules from docker-patterns: package installs that drop
 * their cache, dependency installs that run before the whole context is copied
 * (so the install layer stays cached), a runtime stage that ships only
 * production node_modules, and downloads that pick the CPU architecture at
 * build time.
 */

const { problem } = require('./common');

const CACHE_MOUNT = /--mount=type=cache\b/;
const APT_INSTALL = /\bapt(?:-get)?\s+(?:-\S+\s+)*install\b/;
const APK_ADD = /\bapk\s+(?:-\S+\s+)*add\b/;
const DEPENDENCY_INSTALL = /\bnpm\s+(?:ci|install|i)(?:\s+-[-\w=]+)*\s*(?:$|&&|;|\|)|\b(?:pnpm|yarn)\s+install\b|\bpip3?\s+install\s+(?:\S+\s+)*-r\b|\bbundle\s+install\b|\bgo\s+mod\s+download\b|\bcomposer\s+install\b/;
const WHOLE_CONTEXT = /^(?:--(?!from)\S+\s+)*\.\/?\s+\S+$/;
const URL = /https?:\/\/[^\s"'|;)]+/g;
const ARCH_LITERAL = /amd64|x86_64|arm64|aarch64/;
const ARCH_AT_BUILD = /TARGETARCH|TARGETPLATFORM|uname|--print-architecture|\barch\b/;

function packageCacheProblems(run) {
  const problems = [];
  if (CACHE_MOUNT.test(run.args)) return problems;
  if (APT_INSTALL.test(run.args) && !/\/var\/lib\/apt\/lists/.test(run.args)) {
    problems.push(problem('docker/apt-cleanup', run.line, 'apt-get install keeps the package lists in the layer. End the same RUN with && rm -rf /var/lib/apt/lists/*.'));
  }
  const apkWithCache = run.args.split(/&&|;|\|\|/).some(part => APK_ADD.test(part) && !/--no-cache\b/.test(part));
  if (apkWithCache && !/\/var\/cache\/apk/.test(run.args)) problems.push(problem('docker/apk-no-cache', run.line, 'apk add keeps its index in the layer. Use apk add --no-cache.'));
  return problems;
}

function archProblem(run, pinnedPlatform) {
  if (pinnedPlatform || ARCH_AT_BUILD.test(run.args)) return null;
  const url = (run.args.match(URL) || []).find(candidate => ARCH_LITERAL.test(candidate));
  return url ? problem('docker/arch-neutral', run.line, `${url} hardcodes the CPU architecture. Use ARG TARGETARCH in the URL so buildx can build every platform.`) : null;
}

const imageOf = from => from.args.split(/\s+/).find(word => !word.startsWith('--'));
const stageNameOf = from => /\bAS\s+(\S+)/i.exec(from.args)?.[1];

const NOT_SHIPPED = /^(?:test|tests|dev|debug|ci|lint|e2e)$|[-_](?:test|tests|dev|debug)$/i;
/** The stage that ships: the last one, unless it is a test or debug target */
const runtimeFrom = froms => froms.filter(from => !NOT_SHIPPED.test(stageNameOf(from) || '')).at(-1) || froms.at(-1);

/** The FROMs whose layers ship: the runtime stage and the stages it builds on */
function shippedFroms(list) {
  const froms = list.filter(item => item.keyword === 'FROM');
  const shipped = new Set();
  for (let from = runtimeFrom(froms); from && !shipped.has(from); from = froms.find(candidate => stageNameOf(candidate) === imageOf(from))) shipped.add(from);
  return shipped;
}

const NODE_INSTALL = /\b(?:npm\s+(?:ci|install|i)|(?:yarn|pnpm)\s+install)\b/;
const PROD_ONLY = /--omit[= ]dev|--production|--only[= ]prod|--prod\b|\bprune\b/;

/** The runtime stage copies node_modules from a stage that installed dev dependencies */
function devDependencyProblems(list) {
  const froms = list.filter(item => item.keyword === 'FROM');
  const stageOf = (name, given) => {
    const from = given || froms.find(candidate => stageNameOf(candidate) === name);
    const next = froms[froms.indexOf(from) + 1];
    return from ? list.slice(list.indexOf(from) + 1, next ? list.indexOf(next) : undefined) : [];
  };
  const runtime = runtimeFrom(froms);
  if (!runtime) return [];
  const copies = stageOf(stageNameOf(runtime), runtime).filter(item => item.keyword === 'COPY' && /(?:^|[\s/])node_modules\/?\s/.test(item.args));
  return copies.filter(copy => {
    const segments = stageOf(/--from=(\S+)/.exec(copy.args)?.[1]).filter(item => item.keyword === 'RUN').flatMap(run => run.args.split(/&&|;|\|\|/));
    const installs = segments.filter(part => NODE_INSTALL.test(part) && !/\s(?:-g|--global)\b/.test(part));
    return installs.length > 0 && !segments.some(part => PROD_ONLY.test(part));
  }).map(copy => problem('docker/prod-deps-only', copy.line, 'The runtime stage copies node_modules with dev dependencies. Install with npm ci --omit=dev (or npm prune --omit=dev) in the stage it copies from.'));
}

/** Problems of the RUN steps, stage by stage; the package cache matters only in a stage that ships */
function stepProblems(list) {
  const problems = [];
  const shipped = shippedFroms(list);
  let copiedAll = false;
  let pinnedPlatform = false;
  let ships = false;
  list.forEach(item => {
    if (item.keyword === 'FROM') {
      copiedAll = false;
      pinnedPlatform = /--platform=(?!\$)/.test(item.args);
      ships = shipped.has(item);
    }
    if ((item.keyword === 'COPY' || item.keyword === 'ADD') && WHOLE_CONTEXT.test(item.args.trim())) copiedAll = true;
    if (item.keyword !== 'RUN') return;
    if (ships) problems.push(...packageCacheProblems(item));
    if (copiedAll && DEPENDENCY_INSTALL.test(item.args)) {
      problems.push(problem('docker/layer-order', item.line, 'The dependency install runs after COPY . so any source change reinstalls everything. Copy the manifests (package*.json, requirements.txt) and install first, then COPY the rest.'));
    }
    const arch = archProblem(item, pinnedPlatform);
    if (arch) problems.push(arch);
  });
  return problems;
}

module.exports = { stepProblems, devDependencyProblems, runtimeFrom };
