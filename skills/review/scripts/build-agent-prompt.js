#!/usr/bin/env node
/**
 * Builds the review agents' complete prompt files from the templates in ../prompts and the
 * review-base sources (SKILL.md Two Pillars, AGENT-BRIEF.md), so every run gives every
 * agent the same instructions and no run retypes them.
 *
 * Usage: node build-agent-prompt.js <REVIEW_ENV> --all
 *          routes the changed files (route-agents.js) and builds every prompt, the Spec one when
 *          $ASSETS_DIR/spec.md exists; prints `<prompt file>\t<agent type to spawn>` per agent
 *        node build-agent-prompt.js <REVIEW_ENV> <agent> [changed file ...]
 *          one prompt: a Standards agent (security-agent, ...), test-auditor, or spec-agent;
 *          no files means every changed file. Prints the path it wrote
 * Exit: 0 written, 2 spec-agent without $ASSETS_DIR/spec.md (skip the Spec agent), 64 usage.
 */

const fs = require('fs');
const path = require('path');
const { readEnv } = require('./read-env');
const { notesFor } = require('./agent-notes');
const { route, readChanged, DEFAULT_AGENT } = require('./route-agents');
const { section, optionalSection, fenced, fill, bullets } = require('./prompt-parts');

const REVIEW = path.resolve(__dirname, '..');
const BASE = path.resolve(REVIEW, '..', 'review-base');
const read = file => fs.readFileSync(file, 'utf8');
const readIf = file => (file && fs.existsSync(file) ? read(file).trim() : '');
const template = (file, heading = 'Template') => fenced(section(read(file), heading));
const brief = () => read(path.join(BASE, 'AGENT-BRIEF.md'));
const outputFormat = () => fenced(section(brief(), 'Agent Output Format'));
const baseSkill = () => read(path.join(BASE, 'SKILL.md'));
const commentStyle = () => section(baseSkill(), 'Comment Style Guidelines');

function modeBlock(env, files) {
  if (env.MODE === 'github') {
    const diffs = files.length ? files.map(file => `${env.DIFFS_DIR}/${file.replace(/\//g, '_')}.diff`) : [`${env.DIFFS_DIR}/*.diff`];
    return fill(template(path.join(REVIEW, 'prompts', 'mode-github.md')), { ...env, DIFFS: bullets(diffs) });
  }
  const scope = files.length ? `Your files (review only their hunks):\n${bullets(files)}` : 'Your files: every file in the diff';
  return fill(template(path.join(REVIEW, 'prompts', 'mode-local.md')), { ...env, BRANCH: env.BRANCH || '(detached)', FILES: scope });
}

function focusFor(agent, standards) {
  if (agent === 'test-auditor') return template(standards, 'Test Auditor Focus');
  const focus = optionalSection(brief(), `${agent} Focus`);
  if (!focus) return `No "${agent} Focus" list in review-base: review against your own domain checklist.`;
  return `Focus on the "${agent} Focus" bullets from review-base:\n${focus}`;
}

function standardsPrompt(env, agent, files) {
  const standards = path.join(REVIEW, 'prompts', 'standards-agent.md');
  const additions = section(read(standards), 'Additions by Agent').split('\n').filter(line => line.startsWith(`- ${agent}:`));
  const sources = readIf(path.join(env.ASSETS_DIR, 'standards_sources.txt'));
  return fill(template(standards), {
    MODE_BLOCK: modeBlock(env, files),
    FOCUS: focusFor(agent, standards),
    STANDARDS_SOURCES: sources ? bullets(sources.split('\n')) : 'None documented in this repo.',
    TWO_PILLARS: section(baseSkill(), 'Two Pillars: SSOT and Tests'),
    ADDITIONS: additions.length ? `\nALSO FOR YOU:\n${additions.join('\n')}\n` : '',
    SMELL_BASELINE: section(brief(), 'Smell Baseline'),
    OUTPUT_FORMAT: outputFormat(),
    COMMENT_STYLE: commentStyle(),
  });
}

function specPrompt(env, spec) {
  return fill(template(path.join(REVIEW, 'prompts', 'spec-agent.md')), {
    DIFF: env.MODE === 'github' ? `${env.DIFFS_DIR}/*.diff (every changed file)` : env.DIFF_FILE,
    COMMITS: readIf(env.COMMITS_FILE) || '(none)',
    SPEC: spec,
    OUTPUT_FORMAT: outputFormat(),
    COMMENT_STYLE: commentStyle(),
  });
}

/** Writes $ASSETS_DIR/prompt-<agent>.md and returns its path */
function writePrompt(env, agent, files) {
  const prompt = agent === 'spec-agent' ? specPrompt(env, readIf(path.join(env.ASSETS_DIR, 'spec.md'))) : standardsPrompt(env, agent, files);
  const context = (env.CONTEXT || '').trim();
  const notes = notesFor(env, agent);
  const parts = [
    prompt.trim(),
    context && `REVIEW CONTEXT (what the requester typed; answer it where your domain covers it):\n${context}`,
    notes && `YOUR NOTES FROM EARLIER REVIEWS of this repo (check them against the code; it may have changed):\n${notes}`,
  ];
  const out = path.join(env.ASSETS_DIR, `prompt-${agent}.md`);
  fs.writeFileSync(out, `${parts.filter(Boolean).join('\n\n')}\n`);
  return out;
}

function buildAll(env) {
  const agents = route(readChanged(env.CHANGED_FILES_FILE));
  if (readIf(path.join(env.ASSETS_DIR, 'spec.md'))) agents.push({ agent: 'spec-agent', files: [] });
  agents.forEach(({ agent, files }) => console.log(`${writePrompt(env, agent, files)}\t${DEFAULT_AGENT.has(agent) ? 'general-purpose' : agent}`));
}

function main([envFile, agent, ...files]) {
  if (!envFile || !agent || !fs.existsSync(envFile)) {
    console.error('Usage: build-agent-prompt.js <REVIEW_ENV> --all | <agent> [changed file ...]');
    process.exit(64);
  }
  const env = readEnv(envFile);
  if (agent === '--all') return buildAll(env);
  if (agent === 'spec-agent' && !readIf(path.join(env.ASSETS_DIR, 'spec.md'))) {
    console.error(`No ${path.join(env.ASSETS_DIR, 'spec.md')}: SPEC_SOURCE=none, so skip the Spec agent.`);
    process.exit(2);
  }
  return console.log(writePrompt(env, agent, files));
}

main(process.argv.slice(2));
