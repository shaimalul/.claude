#!/usr/bin/env node
/**
 * Edit Content Guard Hook
 *
 * PreToolUse hook that denies an edit whose content breaks a rule no prompt
 * should have to repeat: a lockfile or package.json edited outside the package
 * manager, a secret written into a file or into npm config, an npm command
 * against the private registry without its token, a credential captured into a
 * shell variable, a commit message outside the Conventional Commits format, and
 * Python run outside a virtualenv (lib/command-rules.js). It also keeps each lintable
 * file as it was before its first edit in the session, the baseline the lint
 * hooks compare to; a failure to keep it never blocks the edit.
 *
 * Exit code 0 = allow, or ask the user about a command too long to parse
 * Exit code 2 = block (also on a payload it cannot read: it fails closed)
 */

const path = require('path');
const { readStdinJson } = require('../lib/hook-io');
const { filePathsOf, commandOf, isMutatingPayload, toolNameOf, sessionIdOf, cwdOf } = require('../lib/tool-target');
const { writtenPaths } = require('../lib/terminal-writes');
const { denyToolUse } = require('../lib/hook-decision');
const { askOrAllow } = require('../lib/ask-gate');
const { isSharedSystemTool } = require('../lib/shared-system-tools');
const { rememberBaseline, markPending } = require('../lib/edit-state');
const { kindOf } = require('../lint/file-kinds');
const { isScopeFile, manifestChangedBy } = require('../lint/scope-files');
const { newTextsOf, contentAfter } = require('../lib/edit-text');
const { readFile } = require('../lib/files');
const rules = require('../lib/content-rules');
const { commandRuleViolation, runFolderOf } = require('../lib/command-rules');

const MAX_JUDGED_LENGTH = 20000;
const isPackageJson = file => path.basename(file) === 'package.json';

/** The dependency fields an edit changes; `after` is null when the edited text cannot be worked out */
function touchedDepFields(before, after, texts) {
  if (after !== null) return rules.changedDepFields(before, after);
  return rules.patchTouchesDeps(texts) ? ['a dependency'] : [];
}

/** The reason an edit tool call breaks a content rule, or null */
function editViolation(input, targets) {
  const lockfile = targets.find(rules.isLockfile);
  if (lockfile) return rules.lockfileReason(lockfile);
  const texts = newTextsOf(input);
  for (const file of targets.filter(isPackageJson)) {
    const before = readFile(file);
    const fields = touchedDepFields(before, contentAfter(input, file, before), texts);
    if (fields.length) return rules.depFieldReason(fields);
  }
  if (targets.some(file => texts.some(text => rules.npmrcToken(file, text)))) return rules.secretReason('an auth token in .npmrc');
  const secret = texts.map(rules.secretIn).find(Boolean);
  return secret ? rules.secretReason(secret) : null;
}

/** A simple command that writes package.json and is not a package manager command */
const rewritesPackageJson = (command, cwd) =>
  rules.segmentsOf(command).some(segment => !rules.PACKAGE_MANAGERS.has(rules.programOf(segment)) && writtenPaths(segment, cwd).some(isPackageJson));

/** The reason a shell command breaks a content rule, or null */
function commandViolation(command, targets, cwd) {
  const lockfile = targets.find(rules.isLockfile);
  if (lockfile) return rules.lockfileReason(lockfile);
  if (rewritesPackageJson(command, cwd)) return rules.SHELL_PACKAGE_JSON_REASON;
  if (rules.commandWritesToken(command)) return rules.secretReason('an auth token in npm config');
  if (targets.length && rules.secretIn(command)) return rules.secretReason(rules.secretIn(command));
  return commandRuleViolation(command, cwd);
}

/** A command too long to parse is still checked for what plain text shows: a secret, a token, a lockfile it writes */
function longCommandViolation(command) {
  const secret = rules.secretIn(command);
  if (secret) return rules.secretReason(secret);
  if (rules.commandWritesToken(command)) return rules.secretReason('an auth token in npm config');
  const lockfile = [...rules.LOCKFILES].find(name => new RegExp(`[>|]\\s*["']?(?:\\S*/)?${name.replace('.', '\\.')}\\b`).test(command));
  return lockfile ? rules.lockfileReason(lockfile) : null;
}

/** Keep the pre-edit text of each lintable or scope-checked target, and of the package.json a package manager command changes; the lint hooks fall back to git when this fails */
function keepBaselines(sessionId, targets, command, cwd) {
  try {
    targets.filter(file => kindOf(file) || isScopeFile(file)).forEach(file => rememberBaseline(sessionId, file));
    const manifest = command && manifestChangedBy(command, runFolderOf(command, cwd));
    if (manifest) {
      rememberBaseline(sessionId, manifest);
      markPending(sessionId, [manifest]);
    }
  } catch (error) {
    console.error(`[edit-content-guard] baseline not kept: ${error.message}`);
  }
}

async function main() {
  const input = await readStdinJson();
  const toolName = toolNameOf(input);
  if (!toolName) denyToolUse('BLOCKED: edit-content-guard received no tool call to check, so it fails closed.');
  if (isSharedSystemTool(toolName)) process.exit(0);

  const cwd = cwdOf(input);
  const mutating = isMutatingPayload(input);
  const command = mutating ? '' : commandOf(input);
  if (command.length > MAX_JUDGED_LENGTH) {
    const reason = longCommandViolation(command);
    if (reason) denyToolUse(`BLOCKED: ${reason}`);
    askOrAllow(input, `A ${command.length}-character command is too long to check for dependency and secret writes. Approve it to continue.`);
  }
  const targets = mutating ? filePathsOf(input).map(target => path.resolve(cwd, target)) : writtenPaths(command, cwd);

  const reason = mutating ? editViolation(input, targets) : command && commandViolation(command, targets, cwd);
  if (reason) denyToolUse(`BLOCKED: ${reason}`);

  keepBaselines(sessionIdOf(input), targets, command, cwd);
  process.exit(0);
}

main().catch(error => {
  denyToolUse(`BLOCKED: edit-content-guard could not read the tool call (${error.message}), so it fails closed.`);
});
