/**
 * Which skills an agent already has in context: the ones its transcript shows
 * it loading, and the ones its agent file preloads.
 */

const path = require('path');
const { readFile } = require('./files');
const { getConfigDir } = require('./paths');
const { readFrontmatterFields } = require('./skill-frontmatter');

const AGENT_NAME = /^[\w-]+$/;

/** A subagent writes its own transcript, in a folder named after the session */
function transcriptOf(transcriptPath, sessionId, agentId) {
  return agentId ? path.join(path.dirname(transcriptPath), sessionId, 'subagents', `agent-${agentId}.jsonl`) : transcriptPath;
}

/** A Skill call, a `/skill` the user typed, or a read of its SKILL.md */
function showsLoad(transcript, skill) {
  const call = new RegExp(`"skill"\\s*:\\s*"${skill}"`);
  const typed = new RegExp(`Base directory for this skill: [^"\\n\\\\]*/skills/${skill}(?![\\w-])`);
  const read = new RegExp(`"(?:file_path|command)"\\s*:\\s*"[^\\n]*?skills/${skill}/SKILL\\.md`);
  return [call, typed, read].some(pattern => pattern.test(transcript));
}

const preloadedBy = agentType =>
  AGENT_NAME.test(agentType || '') ? (readFrontmatterFields(path.join(getConfigDir(), 'agents', `${agentType}.md`)).skills || '').split(/[\s,[\]]+/) : [];

/** The skills of `wanted` the agent does not have yet */
function missingSkills(wanted, { transcriptPath, sessionId, agentId, agentType }) {
  const preloaded = preloadedBy(agentType);
  const rest = wanted.filter(skill => !preloaded.includes(skill));
  const transcript = rest.length && transcriptPath ? readFile(transcriptOf(transcriptPath, sessionId, agentId)) || '' : '';
  return rest.filter(skill => !showsLoad(transcript, skill));
}

module.exports = { missingSkills };
