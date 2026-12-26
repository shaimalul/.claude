#!/usr/bin/env node
/**
 * Skill Gate Hook
 *
 * PreToolUse hook that stops the first write of each kind of file until the
 * skills that own it are loaded (lib/skill-routes.js). It asks once per skill,
 * session, and agent, so a repeated write always goes through. It is a
 * reminder, not a guard: a payload it cannot read is allowed.
 *
 * Exit code 0 = allow, exit code 2 = load the named skills, then repeat the call
 */

const fs = require('fs');
const path = require('path');
const { readStdinJson } = require('../lib/hook-io');
const { filePathsOf, commandOf, isMutatingPayload, sessionIdOf, transcriptPathOf, cwdOf } = require('../lib/tool-target');
const { writtenPaths } = require('../lib/terminal-writes');
const { newTextsOf } = require('../lib/edit-text');
const { denyToolUse } = require('../lib/hook-decision');
const { claimOnce } = require('../lib/once-per-session');
const { getConfigDir } = require('../lib/paths');
const { isScratch } = require('../lint/scope-files');
const { skillsFor } = require('../lib/skill-routes');
const { missingSkills } = require('../lib/loaded-skills');

const isInstalled = skill => fs.existsSync(path.join(getConfigDir(), 'skills', skill, 'SKILL.md'));

/** The files a call writes and the text it puts in them */
function writeOf(input) {
  const cwd = cwdOf(input);
  if (isMutatingPayload(input)) return { files: filePathsOf(input).map(file => path.resolve(cwd, file)), text: newTextsOf(input).join('\n') };
  const command = commandOf(input);
  return { files: command ? writtenPaths(command, cwd) : [], text: command };
}

async function main() {
  const input = await readStdinJson();
  const sessionId = sessionIdOf(input);
  if (!sessionId) return;
  const { files: written, text } = writeOf(input);
  // A path with a shell variable in it may point anywhere, so it is not judged
  const files = written.filter(file => !file.includes('$') && !isScratch(file, cwdOf(input)));
  const wanted = [...new Set(files.flatMap(file => skillsFor(file, text)))].filter(isInstalled);
  if (!wanted.length) return;

  const agentId = input.agent_id || '';
  const missing = missingSkills(wanted, { transcriptPath: transcriptPathOf(input), sessionId, agentId, agentType: input.agent_type });
  const asked = missing.filter(skill => claimOnce(`skill-gate-${skill}`, `${sessionId}:${agentId}`));
  if (!asked.length) return;
  denyToolUse(`Nothing was written yet. First load ${asked.map(skill => `\`${skill}\``).join(', ')} with the Skill tool, all in one step (no Skill tool: run cat ~/.claude/skills/<name>/SKILL.md). Then repeat this write, corrected to follow them.`);
}

main().catch(error => {
  console.error(`[skill-gate] skipped: ${error.message}`);
});
