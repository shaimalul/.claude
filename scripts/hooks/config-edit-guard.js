#!/usr/bin/env node
/**
 * Config Edit Guard Hook
 *
 * PreToolUse hook that puts every agent write to managed configuration in
 * front of the user: CLAUDE.md, rules, agents, skills, the hook machinery, and the
 * files that decide what runs (settings.json, settings.template.json, CI,
 * package.json, evals, .nvmrc). The user's
 * answer is the gate, so there is nothing an agent can write to unlock it. In a
 * session that approves every prompt on its own the edit runs. `p-*` personal files stay free.
 *
 * Exit code 0 = allow, or ask the user when stdout carries an "ask" decision
 * Exit code 2 = block (on a payload it cannot read: it fails closed)
 */

const path = require('path');
const fs = require('fs');
const { readStdinJson } = require('../lib/hook-io');
const { getConfigDir } = require('../lib/paths');
const { filePathsOf, commandOf, isMutatingPayload, toolNameOf } = require('../lib/tool-target');
const { writtenPaths } = require('../lib/terminal-writes');
const { denyToolUse } = require('../lib/hook-decision');
const { askOrAllow } = require('../lib/ask-gate');
const { isSharedSystemTool } = require('../lib/shared-system-tools');
const { HOST_SETTINGS, namesHostSettings, WRITES_SOMETHING } = require('../lib/host-settings');

const CONFIG_DIR = getConfigDir();
const MAX_JUDGED_LENGTH = 20000;

const normalize = value => value.replace(/\\/g, '/').replace(/\/+$/, '');

/**
 * Both the symlinked and the resolved location of the config repo. Hosts
 * differ in which one they report, so a guard that knew a single root would
 * silently stop matching on the other.
 */
const CONFIG_ROOTS = (() => {
  const roots = [normalize(CONFIG_DIR)];
  try {
    roots.push(normalize(fs.realpathSync(CONFIG_DIR)));
  } catch {
    return roots;
  }
  return [...new Set(roots)];
})();

const MANAGED_PATTERNS = [
  /^CLAUDE\.md$/,
  /^rules\/(?!p-)[^/]+\.md$/,
  /^agents\/(?!p-)[^/]+\.md$/,
  /^skills\/(?!p-)[^/]+\//,
  /^scripts\/(?:hooks|lib|lint|tests)\//,
  /^scripts\/[^/]+\.(?:js|sh)$/,
  /^settings(?:\.template|\.local)?\.json$/,
  /^\.github\//,
  /^package(?:-lock)?\.json$/,
  // Eval output is gitignored data, not config
  /^evals\/(?!(?:results|retry)\.json\/?$|\.promptfoo\/)/,
  /^\.nvmrc$/,
];

/** The real location of a path, resolving symlinked ancestors of a file that does not exist yet */
function resolveSymlinks(filePath) {
  try {
    return fs.realpathSync(filePath);
  } catch {
    const parent = path.dirname(filePath);
    if (parent === filePath) return filePath;
    return path.join(resolveSymlinks(parent), path.basename(filePath));
  }
}

/** Path relative to the config repo ('' for the repo itself), or null when the file lives outside it */
function relativeToConfig(filePath) {
  const candidates = new Set([normalize(filePath), normalize(resolveSymlinks(filePath))]);
  for (const candidate of candidates) {
    for (const root of CONFIG_ROOTS) {
      if (candidate === root) return '';
      if (candidate.startsWith(`${root}/`)) return candidate.slice(root.length + 1);
    }
  }
  return null;
}

// Folders that hold managed files: a write aimed at one of them, or at a folder above one, is a managed write
const MANAGED_DIRS = ['rules', 'agents', 'skills', 'scripts/hooks', 'scripts/lib', 'scripts/lint', 'scripts/tests', '.github', 'evals'];

const isManagedFile = relative =>
  relative === '' ||
  MANAGED_PATTERNS.some(pattern => pattern.test(relative) || pattern.test(`${relative}/`)) ||
  MANAGED_DIRS.some(dir => dir === relative || dir.startsWith(`${relative}/`));

async function main() {
  const input = await readStdinJson();
  const toolName = toolNameOf(input);
  if (!toolName) denyToolUse('BLOCKED: config-edit-guard received no tool call to check, so it fails closed.');
  // A GitHub or Atlassian tool edits remote content, which git-guardrails judges
  if (isSharedSystemTool(toolName)) process.exit(0);

  const mutating = isMutatingPayload(input);
  const base = typeof input?.cwd === 'string' ? input.cwd : process.cwd();
  const command = mutating ? '' : commandOf(input);
  // A command this long could keep the parser past the hook timeout, and a timed-out hook lets the tool run
  if (command.length > MAX_JUDGED_LENGTH) {
    askOrAllow(input, `A ${command.length}-character command is too long to check for config writes. Approve it to continue.`);
  }
  const targets = mutating ? filePathsOf(input).map(target => path.resolve(base, target)) : writtenPaths(command, base);
  if (mutating && !targets.length) {
    askOrAllow(input, `'${toolName}' writes a file but names no path the guard can check. Approve it to continue.`);
  }
  const managed = targets.map(relativeToConfig).filter(relative => relative !== null && isManagedFile(relative));
  managed.push(...targets.filter(target => HOST_SETTINGS.includes(path.resolve(target))));
  // Naming the settings file is a write only when the command writes something: `cat` and `jq .` only read
  if (command && namesHostSettings(command) && WRITES_SOMETHING.test(command)) managed.push('the Claude Code user settings.json');

  if (!managed.length) process.exit(0);

  askOrAllow(
    input,
    `'${managed.map(relative => relative || '~/.claude (the config folder itself)').join("', '")}' is managed config. Approve this edit only if it comes from /improve-claude ` +
      'or a change you asked for; a rule change belongs in /improve-claude so every file that states it changes together.'
  );
}

main().catch(error => {
  denyToolUse(`BLOCKED: config-edit-guard could not read the tool call (${error.message}), so it fails closed.`);
});
