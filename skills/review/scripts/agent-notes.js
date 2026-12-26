/**
 * Where each review agent's notes about a repo live between reviews: collect-findings.js
 * saves an answer's `## Memory Notes` here, and build-agent-prompt.js gives them back to
 * the same agent in the next review. Outside the reviewed repo, so a review never changes it.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const MEMORY_ROOT = process.env.AGENT_MEMORY_ROOT || path.join(os.homedir(), '.claude', 'agent-memory');
// The newest notes sit at the end; older ones past this size are left out of the prompt
const MAX_PROMPT_CHARS = 4000;

const repoName = env => env.NAME || path.basename(spawnSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).stdout.trim() || process.cwd());
const notesFile = (env, agent) => path.join(MEMORY_ROOT, repoName(env), `${agent}.md`);
const readNotes = file => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '');

/** Append an agent's notes to its file, once */
function saveNotes(env, agent, notes) {
  const file = notesFile(env, agent);
  if (!notes.trim() || readNotes(file).includes(notes.trim())) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.appendFileSync(file, `\n${notes.trim()}\n`);
  console.log(`memory: ${file}`);
}

/** The notes an agent left in earlier reviews of this repo, or '' */
const notesFor = (env, agent) => readNotes(notesFile(env, agent)).trim().slice(-MAX_PROMPT_CHARS);

module.exports = { saveNotes, notesFor };
