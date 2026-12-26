/**
 * Content rules an edit must pass before it runs: dependencies change only
 * through the package manager, and secrets never land in a file. Each check
 * returns the reason it fails, or null.
 */

const path = require('path');

const LOCKFILES = new Set(['package-lock.json', 'npm-shrinkwrap.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lockb', 'bun.lock', 'poetry.lock', 'uv.lock', 'Pipfile.lock', 'Cargo.lock', 'Gemfile.lock', 'composer.lock', 'go.sum']);
const { MANAGED_FIELDS: DEP_FIELDS } = require('./package-fields');
const PACKAGE_MANAGERS = new Set(['npm', 'pnpm', 'yarn', 'bun', 'npx', 'poetry', 'uv', 'pip', 'pip3', 'cargo', 'bundle', 'composer', 'go']);
// A dependency entry: `"name": "^1.2.3"`, `"@scope/name": "~1"`, `"name": "workspace:*"`
const DEP_ENTRY = /"[@\w./-]+"\s*:\s*"(?:[~^<>=]*\d|workspace:|npm:|file:|link:|git)/;
const SECRETS = [
  [/\bAKIA[0-9A-Z]{16}\b/, 'an AWS access key'],
  [/\bgh[pousr]_[A-Za-z0-9]{36,}\b/, 'a GitHub token'],
  [/\bgithub_pat_[A-Za-z0-9_]{50,}\b/, 'a GitHub token'],
  [/\bsk-(?:proj-|live_|ant-)?[A-Za-z0-9_-]{32,}\b/, 'an API secret key'],
  [/\bxox[abprs]-[A-Za-z0-9-]{20,}\b/, 'a Slack token'],
  [/\bAIza[0-9A-Za-z_-]{35}\b/, 'a Google API key'],
  [/-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/, 'a private key'],
  [/hooks\.slack\.com\/services\/T[A-Z0-9]+\/B[A-Z0-9]+\/[A-Za-z0-9]{20,}/, 'a Slack webhook URL'],
];

// The lockfile names the manager: package-lock.json npm, pnpm-lock.yaml pnpm, yarn.lock yarn, poetry.lock poetry, uv.lock uv
const MANAGER_COMMANDS =
  'Change dependencies through the package manager the lockfile names, so manifest, lockfile, and node_modules change together: npm install <pkg>[@<version>] (-D for dev) / npm uninstall <pkg>; pnpm, yarn, poetry, and uv use add / remove.';

const isLockfile = file => LOCKFILES.has(path.basename(file));

function lockfileReason(file) {
  return `${path.basename(file)} is generated. ${MANAGER_COMMANDS} To regenerate a lockfile that is out of sync or in a merge conflict, run the install command (npm install, pnpm install, yarn).`;
}

function parse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** The dependency fields of package.json that differ between two versions of its text */
function changedDepFields(beforeText, afterText) {
  const [before, after] = [parse(beforeText || '{}'), parse(afterText)];
  if (!before || !after) return [];
  return DEP_FIELDS.filter(field => JSON.stringify(before[field]) !== JSON.stringify(after[field]));
}

const SHELL_PACKAGE_JSON_REASON =
  'This command rewrites package.json outside the package manager. Edit scripts or engines with the edit tool, and change dependencies with the package manager (npm install / npm uninstall / npm pkg set).';

const depFieldReason = fields =>
  `This edit changes ${fields.join(', ')} in package.json by hand. ${MANAGER_COMMANDS} A field with no install command (overrides): npm pkg set <path>=<value>, then npm install. Other fields (scripts, engines) are edited normally.`;

/** The program a simple command runs, after a subshell or group bracket, env assignments, and sudo/env words */
const programOf = segment => segment.trim().replace(/^[({]\s*/, '').split(/\s+/).find(word => !/^\w+=/.test(word) && !['sudo', 'env', 'command'].includes(word)) || '';

/** Simple commands of a command line, split at ; && || | and newlines */
const segmentsOf = command => command.split(/\s*(?:;|&&|\|\||\||\n)\s*/).filter(Boolean);

/** Whether new patch text for package.json, whose result cannot be worked out, touches a dependency */
const patchTouchesDeps = texts => texts.some(text => DEP_ENTRY.test(text) || DEP_FIELDS.some(field => text.includes(`"${field}"`)));

/** The secret kind found in `text`, or null */
function secretIn(text) {
  const hit = SECRETS.find(([pattern]) => pattern.test(text));
  return hit ? hit[1] : null;
}

const secretReason = kind => `The new text contains ${kind}. Never write a secret into a file: read it from the environment (process.env.NAME) and fail fast when it is missing. Rotate it if it is real.`;

// In a file, ${NAME} is npm's own reference to the environment (an escaped \${NAME} in a code template too)
const FILE_AUTH_TOKEN = /_auth(?:Token)?\s*=\s*(?!\\?\$\{\w)\S+/;
// In a command the shell expands $NAME, ${NAME} and $(...), so only an escaped \$ stays a reference
const COMMAND_AUTH_TOKEN = /_auth(?:Token)?\s*[= ]\s*(?!\\\$)\S+/;

/** A literal auth token in .npmrc text, or false */
const npmrcToken = (file, text) => path.basename(file) === '.npmrc' && FILE_AUTH_TOKEN.test(text);

/** A command that puts an auth token into npm config: `npm config set ..._authToken`, or a write naming .npmrc */
const commandWritesToken = command => COMMAND_AUTH_TOKEN.test(command) && /\bnpm\s+config\s+set\b|\.npmrc\b/.test(command);

module.exports = {
  LOCKFILES, PACKAGE_MANAGERS, isLockfile, lockfileReason, changedDepFields, depFieldReason, patchTouchesDeps,
  programOf, segmentsOf, SHELL_PACKAGE_JSON_REASON,
  secretIn, secretReason, npmrcToken, commandWritesToken,
};
