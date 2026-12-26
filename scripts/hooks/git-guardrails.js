#!/usr/bin/env node
/**
 * Guardrails Hook
 *
 * PreToolUse hook that blocks destructive operations, and asks the user before
 * a history rewrite or any shared-system write: GitHub and Atlassian (gh, curl, MCP tools),
 * package publish, docker push, and infra changes. In a session that approves
 * every prompt on its own those writes run; the blocks hold in every session.
 * The list for people is the Shared-System Writes section of
 * rules/git-workflow.md.
 * Project scripts (`npm run x`, `make x`, `bash x.sh`) are judged by the commands inside them.
 *
 * Exit code 2 = block (also on a payload it cannot read: it fails closed)
 * Exit code 0 = allow, or ask the user when stdout carries an "ask" decision
 */

const { readStdinJson } = require('../lib/hook-io');
const { commandOf, toolNameOf } = require('../lib/tool-target');
const { denyToolUse } = require('../lib/hook-decision');
const { askOrAllow, askOrDeny } = require('../lib/ask-gate');
const { mcpWriteTarget } = require('../lib/shared-system-tools');
const { executableText } = require('../lib/shell-text');
const { isGhWrite, isGhApiWrite, isApiCurlWrite, isGhDelete, isGhMerge } = require('../lib/gh-writes');
const { DANGEROUS_PATTERNS, git } = require('../lib/guard-patterns');
const { infraChange } = require('../lib/infra-writes');
const { projectScripts } = require('../lib/project-scripts');

const MAX_JUDGED_LENGTH = 20000;
const MAX_SCRIPT_DEPTH = 2;
const RELEASE_TOOL = /(?:^|;\s*)(?:\w+=\S*\s+)*(?:(?:npx|bunx)\s+(?:-\S+\s+)*|(?:pnpm|yarn)\s+(?:dlx|exec)\s+)?(?:semantic-release|release-it|changeset\s+publish|lerna\s+publish)\b|\b(?:npx|bunx)\s+(?:-\S+\s+)*np\b/;

// Allowed only with the user's yes: they rewrite history, publish, or write to shared systems
const ASK_CHECKS = [
  {
    description: 'a git command that rewrites history',
    matches: exe =>
      git(String.raw`(?:merge|cherry-pick|revert|am|rebase|pull|filter-repo|filter-branch|replace)(?![\w-])(?!\s+--(?:abort|continue|quit|skip)\b)`).test(exe),
  },
  { description: 'a gh write', matches: isGhWrite },
  { description: 'a gh api write', matches: isGhApiWrite },
  { description: 'a curl write to GitHub or Atlassian', matches: isApiCurlWrite },
  { description: 'a package publish', matches: exe => /\b(?:npm|pnpm|yarn|bun)\s+(?:-\S+\s+)*publish\b|\bnpm\s+version\s+(?:major|minor|patch|pre\w*|from-git|\d)/.test(exe) },
  { description: 'a release tool', matches: exe => RELEASE_TOOL.test(exe) },
  { description: 'a docker push', matches: exe => /\bdocker(?:-compose|\s+compose)?\s+(?:image\s+)?push\b|\bdocker\s+buildx\s+(?:build|bake)\b[^;&|]*\s--push\b/.test(exe) },
];

const GITHUB_PUSH_OR_DELETE = /(?:^|[_-])(?:push_files|create_or_update_file|delete_file|merge_pull_request|delete_repository)$/;

/** What the command itself does that needs the user's yes, or null */
function askReason(executable, command) {
  const needsYes = ASK_CHECKS.find(check => check.matches(executable, command));
  if (needsYes) return `runs ${needsYes.description}`;
  const infra = infraChange(executable);
  return infra ? `runs an infra change (${infra})` : null;
}

/**
 * The verdict on one piece of shell text: `{ deny }`, `{ ask }`, or null.
 * An ask is `unchecked` when part of what runs could not be held against the deny list.
 */
function judge(command, cwd, depth) {
  const executable = executableText(command);
  const dangerous = DANGEROUS_PATTERNS.find(({ pattern }) => pattern.test(executable));
  if (dangerous) return { deny: `matches dangerous pattern '${dangerous.description}'` };
  if (isGhDelete(executable)) return { deny: 'permanently deletes something on GitHub' };
  if (isGhMerge(executable)) return { deny: 'merges a pull request, which the user does' };

  const ask = askReason(executable, command);
  let verdict = ask ? { ask } : null;
  if (depth >= MAX_SCRIPT_DEPTH) return verdict;

  for (const script of projectScripts(executable, cwd)) {
    const inner = script.tooLarge ? { ask: 'is too large for the guard to read', unchecked: true } : judge(script.text, script.cwd, depth + 1);
    // A soft entry holds more text than will run, so its deny is only a reason to ask
    if (inner?.deny && !script.soft) return { deny: `runs ${script.label}, which ${inner.deny}` };
    const reason = inner?.ask || inner?.deny;
    if (!reason) continue;
    const unchecked = Boolean(verdict?.unchecked || inner.unchecked || inner.deny);
    verdict = { ask: verdict?.ask || `runs ${script.label}, which ${reason}`, unchecked };
  }
  return verdict;
}

async function main() {
  const input = await readStdinJson();
  const toolName = toolNameOf(input);
  if (!toolName) denyToolUse('BLOCKED: git-guardrails received no tool call to check, so it fails closed.');

  if (GITHUB_PUSH_OR_DELETE.test(toolName) && mcpWriteTarget(toolName)) {
    denyToolUse(`BLOCKED: '${toolName}' pushes to or deletes from GitHub. The user pushes and deletes; give them the step instead.`);
  }
  if (/atlassian/i.test(toolName) && /executeDestructive$/.test(toolName)) {
    denyToolUse(`BLOCKED: '${toolName}' deletes from Atlassian. The user deletes; give them the step instead.`);
  }
  const target = mcpWriteTarget(toolName);
  if (target) askOrAllow(input, `'${toolName}' writes to ${target}. Approve it to continue.`);

  const command = commandOf(input);
  if (!command) process.exit(0);
  // A command this long could keep the regexes past the hook timeout, and a timed-out hook lets the tool run
  if (command.length > MAX_JUDGED_LENGTH) askOrDeny(input, `A ${command.length}-character command is too long to judge safely. Approve it to continue.`);

  const verdict = judge(command, input.cwd || process.cwd(), 0);
  if (verdict?.deny) denyToolUse(`BLOCKED: '${command}' ${verdict.deny}. The user has prevented you from doing this.`);
  if (verdict?.ask) (verdict.unchecked ? askOrDeny : askOrAllow)(input, `'${command}' ${verdict.ask}, which needs the user's approval.`);

  process.exit(0);
}

main().catch(error => {
  denyToolUse(`BLOCKED: git-guardrails could not read the tool call (${error.message}), so it fails closed.`);
});
