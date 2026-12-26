/**
 * Whether an npm, pnpm, or yarn command reaches the private GitHub Packages
 * registry without the token its .npmrc reads from ${GITHUB_TOKEN}. A command
 * reaches it when the registry is the default, when it names a package in a
 * scope mapped to it, or when it installs a project that depends on one.
 * Files are read only for a command that runs a registry client, and only a
 * small regular file is read, so no file can hang or crash the guard.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { findUp } = require('./find-up');
const { statementsOf, wordsOf } = require('./shell-statements');
const { DEP_FIELDS } = require('./package-fields');

const NPM_CLIENTS = new Set(['npm', 'pnpm', 'yarn']);
const REGISTRY_VERBS = /^(?:install|i|ci|add|update|up|view|info|publish|outdated)$/;
const INSTALL_VERBS = /^(?:install|i|ci|update|up|outdated)$/;
const MAX_CONFIG_BYTES = 64 * 1024;
const PRIVATE = 'npm\\.pkg\\.github\\.com';
const READS_TOKEN = new RegExp(`${PRIVATE}[^\\n]*\\$\\{GITHUB_TOKEN\\}`);
const DEFAULT_PRIVATE = new RegExp(`^[ \\t]*registry[ \\t]*=[ \\t]*https?://${PRIVATE}`, 'm');
const PRIVATE_SCOPE = new RegExp(`^[ \\t]*(@[\\w.-]+):registry[ \\t]*=[ \\t]*https?://${PRIVATE}`, 'gm');

/** The text of a small regular file, or '' */
function readSmall(file) {
  try {
    const stat = fs.statSync(file);
    return stat.isFile() && stat.size <= MAX_CONFIG_BYTES ? fs.readFileSync(file, 'utf8') : '';
  } catch {
    return '';
  }
}

/** What the .npmrc files above `cwd` say about the private registry */
function registryConfig(cwd) {
  const found = findUp(cwd, ['.npmrc']);
  const text = [found ? readSmall(path.join(found.dir, found.name)) : '', readSmall(path.join(os.homedir(), '.npmrc'))].join('\n');
  return { readsToken: READS_TOKEN.test(text), isDefault: DEFAULT_PRIVATE.test(text), scopes: [...text.matchAll(PRIVATE_SCOPE)].map(([, scope]) => scope) };
}

function projectUsesScopes(cwd, scopes) {
  const found = findUp(cwd, ['package.json']);
  try {
    const manifest = JSON.parse(found ? readSmall(path.join(found.dir, found.name)) || '{}' : '{}');
    if (!manifest || typeof manifest !== 'object') return false;
    return DEP_FIELDS.some(field => Object.keys(manifest[field] || {}).some(name => scopes.some(scope => name.startsWith(`${scope}/`))));
  } catch {
    return false;
  }
}

/** Registry calls of the command with no token passed, as { verb, packages } */
function registryCalls(command) {
  return statementsOf(command).flat().map(wordsOf).flatMap(words => {
    const index = words.findIndex(word => !/^\w+=/.test(word));
    if (!NPM_CLIENTS.has(words[index]) || words.slice(0, index).some(word => word.startsWith('GITHUB_TOKEN='))) return [];
    const args = words.slice(index + 1).filter(word => !word.startsWith('-'));
    const verb = args[0] ?? (words[index] === 'yarn' ? 'install' : '');
    return REGISTRY_VERBS.test(verb) ? [{ verb, packages: args.slice(1) }] : [];
  });
}

function npmNeedsToken(command, cwd) {
  if (process.env.GITHUB_TOKEN) return false;
  const calls = registryCalls(command);
  if (!calls.length) return false;
  const config = registryConfig(cwd);
  if (!config.readsToken) return false;
  return calls.some(({ verb, packages }) => config.isDefault
    || packages.some(name => config.scopes.some(scope => name.startsWith(`${scope}/`)))
    || (INSTALL_VERBS.test(verb) && !packages.length && projectUsesScopes(cwd, config.scopes)));
}

const npmTokenReason =
  'This .npmrc reads ${GITHUB_TOKEN}, which the agent terminal does not have, so npm answers E401. Pass it for this command only: GITHUB_TOKEN="$(gh auth token)" <the npm command>. ' +
  'If that still answers E401, ask the user to run `gh auth refresh -s read:packages`. Never write the token into a file or echo it.';

module.exports = { npmNeedsToken, npmTokenReason, NPM_CLIENTS };
