/**
 * Changes a turn made that nobody asked for: a dependency added, removed, or
 * moved to another version, a package.json script, or a tooling file. A change
 * counts as asked for when a user message names it, or as disclosed when the
 * agent's final message names it (an upgrade with its new version).
 */

const path = require('path');
const { readFile } = require('../lib/files');
const { isPackageJson, isToolingFile } = require('./scope-files');

const DEP_FIELDS = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'];
const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const names = (text, name) => new RegExp(`(?<![\\w@/.-])${escape(name)}(?![\\w-])`, 'i').test(text);

const parse = text => {
  try {
    return JSON.parse(text || '{}');
  } catch {
    return {};
  }
};

/** One change per key whose value differs between two maps */
function mapChanges(before = {}, after = {}, label) {
  return [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(key => before[key] !== after[key]).map(key => {
    if (!(key in before)) return { name: key, text: `adds ${label}${key} ${after[key]}` };
    if (!(key in after)) return { name: key, text: `removes ${label}${key}` };
    return { name: key, version: after[key], text: `changes ${label}${key} ${before[key]} → ${after[key]}` };
  });
}

function manifestChanges(file, baseline) {
  const [before, after] = [parse(baseline), parse(readFile(file))];
  const deps = DEP_FIELDS.flatMap(field => mapChanges(before[field], after[field], ''));
  return [...deps, ...mapChanges(before.scripts, after.scripts, 'script ')].map(change => ({ ...change, text: `${file} ${change.text}` }));
}

// Words a user writes for a tooling file's kind ("add a CI workflow"), so asking for the kind asks for the file
const KIND_WORDS = [
  [/\/\.github\/workflows\//, ['workflow', 'github actions', 'pipeline', 'CI']],
  [/(?:^|\/)(?:Dockerfile|\.dockerignore)$/, ['Dockerfile', 'docker image', 'container image']],
  [/(?:^|\/)(?:docker-)?compose\.ya?ml$/, ['docker compose', 'compose file']],
  [/(?:^|\/)Makefile$/, ['Makefile', 'make target']],
];

function toolingChange(file, baseline) {
  if (readFile(file) === (baseline ?? '')) return [];
  const base = path.basename(file);
  const kindWords = KIND_WORDS.filter(([pattern]) => pattern.test(path.resolve(file))).flatMap(([, words]) => words);
  return [{ name: base, aliases: [base.replace(/^\./, ''), base.replace(/\.[^.]+$/, ''), ...kindWords], text: `${file} changed` }];
}

const asked = (change, userTexts) => [change.name, ...(change.aliases || [])].some(name => userTexts.some(text => names(text, name)));
const disclosed = (change, finalMessage) =>
  [change.name, ...(change.aliases || [])].some(name => names(finalMessage, name)) && (!change.version || finalMessage.includes(change.version));

// The stop gate's own message opens with this; the host may log it as a user message, which must not count as asking
const UNREQUESTED_HEADER = 'This session changed things nobody asked for:';

/** The changes in `files` that no user message asked for and the final message does not name */
function unrequestedChanges(files, baselineOf, { userTexts, finalMessage }) {
  const requests = userTexts.filter(text => !text.includes(UNREQUESTED_HEADER));
  const changes = files.flatMap(file => {
    if (isPackageJson(file)) return manifestChanges(file, baselineOf(file));
    return isToolingFile(file) ? toolingChange(file, baselineOf(file)) : [];
  });
  return changes.filter(change => !asked(change, requests) && !disclosed(change, finalMessage || '')).map(change => change.text);
}

module.exports = { unrequestedChanges, UNREQUESTED_HEADER };
