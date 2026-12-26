#!/usr/bin/env node
/**
 * The Agent Routing Table of a review: which specialist agents review which changed files.
 * The single source of the routing; review-base SKILL.md and check-review-run.js read it here.
 *
 * Usage: node route-agents.js <REVIEW_ENV>
 * Prints one line per agent: `<agent> [its files ...]`. An always-run agent has no files: it sees every file.
 */

const fs = require('fs');
const path = require('path');

const ALWAYS = ['security-agent', 'architect-agent', 'bug-finder-agent'];
const BACKEND_DIR = /(?:^|\/)(?:controllers|services|repositories|middleware|routes|server)\//;
const BACKEND_NAME = /(?:-(?:service|controller|repository)\.|^server\.)[^/]*$/;
const base = file => path.posix.basename(file);

// Agent, and the test a changed path passes to be routed to it, in the order the prompts are built
const ROUTES = [
  ['frontend-agent', file => /\.(?:tsx|jsx|css|scss)$/.test(file)],
  ['ux-agent', file => /\.(?:tsx|jsx|css|scss)$/.test(file)],
  ['backend-agent', file => /\.(?:ts|js|mjs|cjs)$/.test(file) && (BACKEND_DIR.test(file) || BACKEND_NAME.test(base(file)))],
  ['devops-agent', file => /\.(?:tf|ya?ml)$/.test(file) || /^(?:Dockerfile|docker-compose)/.test(base(file))],
  ['ai-agent', file => /openai|llm|prompt|embedding|(?:^|\/)ai[/-]/i.test(file)],
  ['test-auditor', file => /\.(?:test|spec)\.[^/]+$/.test(file) || /(?:^|\/)(?:__tests__|tests?)\//.test(file)],
];

// Agents that are not a named custom agent: the host's default agent runs their prompt
const DEFAULT_AGENT = new Set(['test-auditor', 'spec-agent']);

/** [{ agent, files }] for the changed paths: the always-run agents first, with no files */
function route(changed) {
  const routed = ROUTES.map(([agent, matches]) => ({ agent, files: changed.filter(matches) })).filter(({ files }) => files.length);
  return [...ALWAYS.map(agent => ({ agent, files: [] })), ...routed];
}

const readChanged = file => fs.readFileSync(file, 'utf8').split('\n').filter(Boolean);

if (require.main === module) {
  const { readEnv } = require('./read-env');
  const [envFile] = process.argv.slice(2);
  if (!envFile || !fs.existsSync(envFile)) {
    console.error('Usage: route-agents.js <REVIEW_ENV>');
    process.exit(64);
  }
  route(readChanged(readEnv(envFile).CHANGED_FILES_FILE)).forEach(({ agent, files }) => console.log([agent, ...files].join(' ')));
}

module.exports = { route, readChanged, ALWAYS, DEFAULT_AGENT };
