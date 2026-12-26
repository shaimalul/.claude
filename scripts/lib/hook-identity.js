/**
 * Hook identity: the repo-relative script a hook command runs, so the same
 * hook written with different home prefixes, runners, or legacy names
 * compares equal.
 *
 * Commands come in two shapes: nested in a matcher group
 * (`{ matcher, hooks: [{ command }] }`) or listed flat
 * (`{ type, command }`).
 */

const path = require('path');

const CONFIG_DIR_NAMES = ['.claude'];

// Interpreters, and the wrapper that resolves node for hooks spawned without a login PATH
const RUNNER = /^(?:node|bash|sh|python3?|\S*scripts\/hooks\/run-node\.sh)\s+/;

// Legacy notification hooks -> the play-sound.sh invocation that replaced them.
// Without this a settings.json written before the sounds were bundled keeps its
// old hook AND gains the new one, so every event fires twice.
const WRAPPER_MAP = {
  'scripts/hooks/notify-wrapper.sh': 'scripts/hooks/play-sound.sh notify',
  'plugins/claude-notifier-plugin/scripts/notify.sh': 'scripts/hooks/play-sound.sh notify',
  'scripts/hooks/play-sound.sh': 'scripts/hooks/play-sound.sh done',
  'afplay /System/Library/Sounds/Submarine.aiff': 'scripts/hooks/play-sound.sh done'
};

const homePrefixes = homeDir =>
  CONFIG_DIR_NAMES.flatMap(dir => [`__HOME__/${dir}/`, `${homeDir}/${dir}/`, `~/${dir}/`]);

/** The command without its runner and config-root prefix, and the root it named */
function stripPrefixes(command, homeDir) {
  const cleaned = command.trim().replace(RUNNER, '');
  for (const prefix of homePrefixes(homeDir)) {
    if (cleaned.startsWith(prefix)) {
      return { rest: cleaned.slice(prefix.length), dir: prefix.split('/').slice(-2, -1)[0] };
    }
  }
  return { rest: cleaned, dir: null };
}

/**
 * Extract canonical identity from a hook command string.
 * Strips runner prefix and home dir prefix.
 */
function getHookIdentity(command, homeDir) {
  const { rest } = stripPrefixes(command, homeDir);
  return WRAPPER_MAP[rest] || rest;
}

/** The command an entry runs, in either the nested or the flat shape */
function entryCommand(hookEntry) {
  return hookEntry?.hooks ? hookEntry.hooks[0]?.command : hookEntry?.command;
}

/**
 * Get identity for a hook entry (uses first hook's command).
 */
function getEntryIdentity(hookEntry, homeDir) {
  const command = entryCommand(hookEntry);
  return command ? getHookIdentity(command, homeDir) : null;
}

/**
 * Repo script a hook command runs, when the command names it through a
 * config root (`~/.claude/`). Relative commands and
 * external binaries return null: their existence is not the repo's to judge.
 */
function repoScriptPath(command, homeDir) {
  const { rest, dir } = stripPrefixes(command, homeDir);
  if (!dir) return null;
  return path.join(homeDir, dir, rest.split(/\s+/)[0]);
}

/** Identities of every hook a settings object registers, across all events */
function templateIdentities(settings, homeDir) {
  return new Set(
    Object.values(settings.hooks || {}).flat()
      .map(entry => getEntryIdentity(entry, homeDir))
      .filter(Boolean)
  );
}

module.exports = { getHookIdentity, getEntryIdentity, entryCommand, repoScriptPath, templateIdentities };
