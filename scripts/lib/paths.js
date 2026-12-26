/**
 * Well-known directories of this Claude Code configuration
 */

const os = require('os');
const path = require('path');

/**
 * Get the user's home directory (cross-platform)
 */
function getHomeDir() {
  return os.homedir();
}

/** Claude Code's user folder, which `CLAUDE_CONFIG_DIR` relocates for Claude Code itself */
function getClaudeDir() {
  return process.env.CLAUDE_CONFIG_DIR || path.join(getHomeDir(), '.claude');
}

/**
 * Get the config directory. `AGENT_CONFIG_DIR` points the hooks at another
 * checkout of this repo, such as a worktree under test.
 */
function getConfigDir() {
  return process.env.AGENT_CONFIG_DIR || getClaudeDir();
}

/**
 * Get the sessions directory
 */
function getSessionsDir() {
  return path.join(getConfigDir(), 'sessions');
}

module.exports = {
  getHomeDir,
  getConfigDir,
  getSessionsDir,
  getClaudeDir
};
