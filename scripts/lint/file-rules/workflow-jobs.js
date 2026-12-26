/**
 * Job-level GitHub Actions rules from cicd-patterns: a timeout on every runner
 * job, no write-all permissions, no secrets: inherit to another organisation's
 * workflow, and actions from outside GitHub and the repo's own organisation
 * pinned to a commit SHA, since a tag can be moved.
 */

const path = require('path');
const { spawnSync } = require('child_process');
const { problem } = require('./common');
const { findUp } = require('../../lib/find-up');

const FIRST_PARTY = new Set(['actions', 'github']);
const SHA = /^[0-9a-f]{40}$/;
const owners = new Map();

/** The GitHub owner of the repo a file is in, from its origin remote; null when unknown */
function repoOwner(file) {
  const root = findUp(path.dirname(file), ['.git'])?.dir;
  if (!root) return null;
  if (!owners.has(root)) {
    const url = spawnSync('git', ['-C', root, 'config', '--get', 'remote.origin.url'], { encoding: 'utf8' }).stdout || '';
    owners.set(root, /github\.com[:/]([^/]+)\//.exec(url)?.[1]?.toLowerCase() || null);
  }
  return owners.get(root);
}

/** Jobs as { name, line, keys }: the keys written directly under each job, with their values */
function jobsOf(lines) {
  const start = lines.findIndex(entry => /^jobs:\s*$/.test(entry.text));
  const jobs = [];
  let jobIndent = null;
  let keyIndent = null;
  for (const entry of lines.slice(start + 1)) {
    const indent = entry.text.search(/\S/);
    if (start < 0 || indent === 0) break;
    if (indent < 0 || /^\s*#/.test(entry.text)) continue;
    jobIndent ??= indent;
    if (indent === jobIndent) {
      jobs.push({ name: entry.text.trim().replace(/:.*$/, ''), line: entry.line, keys: new Map() });
      keyIndent = null;
    } else if (jobs.length) {
      keyIndent ??= indent;
      const [, key, value] = /^\s*([\w-]+):\s*(.*)$/.exec(entry.text) || [];
      if (indent === keyIndent && key) jobs.at(-1).keys.set(key, value.replace(/\s+#.*$/, '').trim());
    }
  }
  return jobs;
}

function jobKeyProblems(lines, owner) {
  return jobsOf(lines).flatMap(job => {
    const calledOwner = /^["']?(\w[\w-]*)\//.exec(job.keys.get('uses') || '')?.[1]?.toLowerCase();
    if (owner && calledOwner && calledOwner !== owner && job.keys.get('secrets') === 'inherit') {
      return [problem('ci/no-inherit-external', job.line, `Job "${job.name}" passes every secret to ${calledOwner}'s workflow. List the secrets it needs under secrets:.`)];
    }
    if (!job.keys.has('runs-on') || job.keys.has('timeout-minutes')) return [];
    return [problem('ci/timeout-minutes', job.line, `Job "${job.name}" has no timeout-minutes, so a hung step holds the runner for 6 hours. Set timeout-minutes.`)];
  });
}

/** A tag or version ref on an action from outside GitHub and the repo's owner */
function shaPinProblem(entry, owner) {
  const uses = /^\s*(?:-\s+)?uses:\s*["']?([^\s"'#]+)/.exec(entry.text)?.[1];
  const [action, ref] = (uses || '').split('@');
  const actionOwner = action.split('/')[0].toLowerCase();
  if (!owner || !ref || SHA.test(ref) || /^(?:main|master|HEAD|latest|develop|dev|trunk)$/.test(ref) || FIRST_PARTY.has(actionOwner) || actionOwner === owner) return null;
  return problem('ci/pinned-action-sha', entry.line, `${uses} is pinned to a tag, which its owner can move. Pin it to the full commit SHA (@<sha> # ${ref}).`);
}

function jobProblems(file, lines) {
  const owner = file ? repoOwner(file) : null;
  return [
    ...jobKeyProblems(lines, owner),
    ...lines.filter(entry => /^\s*permissions:\s*write-all\b/.test(entry.text)).map(entry => problem('ci/no-write-all', entry.line, 'permissions: write-all grants every scope. List only the scopes the job needs (contents: read, ...).')),
    ...lines.map(entry => shaPinProblem(entry, owner)).filter(Boolean),
  ];
}

module.exports = { jobProblems };
