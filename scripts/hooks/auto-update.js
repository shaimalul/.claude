/**
 * Auto-Update - Pull config updates on session start
 *
 * Called by session-start.js to check for and pull updates from the config
 * repository. Uses fetch + fast-forward merge with stash/pop to safely update
 * even with local changes. Exported as run() so it needs no settings.json entry.
 */

const fs = require('fs');
const path = require('path');
const { getConfigDir, getHomeDir } = require('../lib/paths');
const { runCommand } = require('../lib/system');
const { renderSettings, TEMPLATE_FILE } = require('../lib/render-settings');
const { log } = require('../lib/hook-io');

const THROTTLE_MINUTES = 720;
const FETCH_TIMEOUT_MS = 5000;
const LOG_PREFIX = '[AutoUpdate]';

// Top-level directory -> label used in the update summary
const CATEGORIES = [
  ['skills/', 'skill'],
  ['agents/', 'agent'],
  ['rules/', 'rule'],
  ['scripts/', 'script'],
];

const gitIn = cwd => (cmd, options = {}) => runCommand(cmd, { cwd, ...options });

function isThrottled(throttleFile) {
  try {
    return (Date.now() - fs.statSync(throttleFile).mtimeMs) / 60000 < THROTTLE_MINUTES;
  } catch {
    return false;
  }
}

/** "2 skill(s), 1 other file(s)" for the changed paths */
function categorizeChanges(files) {
  const counts = new Map();
  for (const file of files) {
    const match = CATEGORIES.find(([prefix]) => file.startsWith(prefix));
    const label = match ? match[1] : 'other file';
    counts.set(label, (counts.get(label) || 0) + 1);
  }
  const order = [...CATEGORIES.map(([, label]) => label), 'other file'];
  return order.filter(label => counts.has(label)).map(label => `${counts.get(label)} ${label}(s)`);
}

/** Commits origin/main is ahead by, or 0 when this checkout should not update */
function commitsToPull(git, configDir, note) {
  if (!git('git rev-parse --git-dir').success) return 0;

  const branch = git('git symbolic-ref --short HEAD');
  if (!branch.success || branch.output !== 'main') return 0;

  const throttleFile = path.join(configDir, '.last-update-check');
  if (isThrottled(throttleFile)) return 0;
  fs.writeFileSync(throttleFile, new Date().toISOString(), 'utf8');

  if (!git('git fetch origin main --quiet', { timeout: FETCH_TIMEOUT_MS }).success) {
    note(`${LOG_PREFIX} Fetch failed (network issue?), continuing without update`);
    return 0;
  }

  const behind = git('git rev-list --count HEAD..origin/main');
  return behind.success ? parseInt(behind.output, 10) : 0;
}

/** Fast-forward to origin/main, carrying local changes across. Returns success */
function fastForward(git, note) {
  const status = git('git status --porcelain');
  const isDirty = status.success && status.output.length > 0;

  if (isDirty) {
    if (!git('git stash push -m "auto-update-stash"').success) {
      note(`${LOG_PREFIX} Could not stash local changes, skipping update`);
      return false;
    }
    note(`${LOG_PREFIX} Stashed local changes before update`);
  }

  const merged = git('git merge --ff-only origin/main').success;
  if (!merged) note(`${LOG_PREFIX} Cannot fast-forward merge. Run manually: cd ~/.claude && git pull`);

  if (isDirty) restoreStash(git, merged, note);
  return merged;
}

function restoreStash(git, afterMerge, note) {
  const popped = git('git stash pop').success;
  if (!afterMerge) return;
  if (popped) {
    note(`${LOG_PREFIX} Restored local changes after update`);
  } else {
    note(`${LOG_PREFIX} WARNING: Stash pop failed (conflict?). Your changes are in 'git stash list'.`);
    note(`${LOG_PREFIX} Run: cd ~/.claude && git stash pop`);
  }
}

function reportUpdate(git, configDir, commits, note) {
  const diff = git(`git diff --name-only HEAD~${commits}..HEAD`);
  const changed = diff.success ? diff.output.split('\n').filter(Boolean) : [];

  if (changed.includes(TEMPLATE_FILE)) {
    const { message } = renderSettings(configDir, getHomeDir());
    note(`${LOG_PREFIX} ${message}. Restart Claude Code to apply hook changes.`);
  }

  // The lint hooks load ESLint from node_modules; npm is too slow for the session-start timeout
  if (changed.includes('package-lock.json')) {
    note(`${LOG_PREFIX} Dependencies changed. Run: npm --prefix ~/.claude ci --omit=dev`);
  }

  const categories = categorizeChanges(changed);
  const summary = categories.length > 0 ? `: ${categories.join(', ')}` : '';
  note(`${LOG_PREFIX} Updated config (${commits} commit${commits > 1 ? 's' : ''}${summary})`);
}

function main(note) {
  const configDir = getConfigDir();
  const git = gitIn(configDir);

  const commits = commitsToPull(git, configDir, note);
  if (commits === 0) return;

  if (fastForward(git, note)) reportUpdate(git, configDir, commits, note);
}

/** Pull updates; logs each notice to stderr and returns them for the caller to surface */
function run() {
  const notices = [];
  const note = message => {
    log(message);
    notices.push(message);
  };
  try {
    main(note);
  } catch (err) {
    note(`${LOG_PREFIX} Error: ${err.message}`);
  }
  return notices;
}

module.exports = { run };
