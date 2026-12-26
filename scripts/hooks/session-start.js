#!/usr/bin/env node
/**
 * SessionStart Hook - Load previous context on new session
 *
 * Cross-platform (Windows, macOS, Linux)
 *
 * Runs when a new agent session starts. Pulls config updates, upserts the
 * shared MCP servers (ensure-mcp-servers.js), then hands the
 * agent the latest session notes and the project's package manager as
 * additionalContext, and shows update notices to the user as a systemMessage.
 * Stderr on exit 0 reaches neither, so it only carries diagnostics.
 */

const { getSessionsDir } = require('../lib/paths');
const { findFiles, ensureDir, readFile } = require('../lib/files');
const { isEmptyNote } = require('../lib/session-note');
const { log, output } = require('../lib/hook-io');
const { getPackageManager, getSelectionPrompt } = require('../lib/package-manager');
const { run: runAutoUpdate } = require('./auto-update');
const { run: ensureMcpServers } = require('./ensure-mcp-servers');

/** Lines of context for the agent: latest session notes and package manager */
function sessionContext() {
  const sessionsDir = getSessionsDir();
  ensureDir(sessionsDir);
  const context = [];

  const recentSessions = findFiles(sessionsDir, '*-session.tmp', { maxAge: 7 });
  if (recentSessions.length > 0) {
    const latest = recentSessions[0];
    log(`[SessionStart] Found ${recentSessions.length} recent session(s)`);
    log(`[SessionStart] Latest: ${latest.path}`);
    if (!isEmptyNote(readFile(latest.path))) {
      context.push(`Latest session notes (read if the task continues earlier work): ${latest.path}`);
    }
  }

  const pm = getPackageManager();
  log(`[SessionStart] Package manager: ${pm.name} (${pm.source})`);
  context.push(`Package manager: ${pm.name} (${pm.source})`);
  if (pm.source === 'fallback' || pm.source === 'default') {
    log('[SessionStart] No package manager preference found.');
    log(getSelectionPrompt());
  }
  return context;
}

function main() {
  const notices = runAutoUpdate();
  ensureMcpServers();
  const context = sessionContext();
  output({
    ...(notices.length > 0 && { systemMessage: notices.join('\n') }),
    hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: context.join('\n') },
  });
}

try {
  main();
} catch (err) {
  console.error('[SessionStart] Error:', err.message);
}
