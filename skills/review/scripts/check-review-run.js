#!/usr/bin/env node
/**
 * Holds a finished review run to the Enforced line of review/SKILL.md, from the files in its
 * assets folder. The review runs it last and fixes every FAIL before it reports.
 *
 * Usage: node check-review-run.js <REVIEW_ENV>
 * Exit: 0 every check passed, 1 a check failed (each FAIL says what to fix), 64 usage.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { readEnv } = require('./read-env');
const { route, readChanged, ALWAYS } = require('./route-agents');
const { PREFIX_AT_START, voiceProblems } = require('./findings-format');
const { checkReportRules, marker } = require('./check-review-report');

// Reviewers that are scripts: they answer without a prompt file
const SCRIPT_REVIEWERS = { lint: 'node ~/.claude/skills/review/scripts/lint-findings.js <REVIEW_ENV>' };
const REPORT_FRAGMENT = 'review-report.content.html';
const REPORT_PAGE = 'review-report.html';
const AI_SIGNATURE = /co-authored-by|(?:generated|written) (?:by|with) (?:ai|copilot|claude|chatgpt|an? (?:ai|llm))|🤖/i;

function checkReport(env, fail) {
  const file = path.join(env.ASSETS_DIR, REPORT_FRAGMENT);
  if (!fs.existsSync(file) || !fs.readFileSync(file, 'utf8').trim()) {
    fail(`no report: write its content to ${file} (Phase 6), never anywhere else`);
    return '';
  }
  const report = fs.readFileSync(file, 'utf8');
  checkReportRules(report, { mode: env.MODE, hasSpec: fs.existsSync(path.join(env.ASSETS_DIR, 'spec.md')) }, fail);
  if (!fs.existsSync(path.join(env.ASSETS_DIR, REPORT_PAGE))) fail(`the report page is not built: run html-report's build-report.js on ${file} to write ${REPORT_PAGE}`);
  return report;
}

/** The agents that must answer: the always-run three, and every agent the changed files route to */
function expectedAgents(env) {
  const changed = env.CHANGED_FILES_FILE && fs.existsSync(env.CHANGED_FILES_FILE) ? readChanged(env.CHANGED_FILES_FILE) : [];
  return changed.length ? route(changed).map(({ agent }) => agent) : ALWAYS;
}

function checkAgents(env, report, fail) {
  const assets = env.ASSETS_DIR;
  const has = name => fs.existsSync(path.join(assets, name));
  const answered = fs.readdirSync(assets).map(name => /^agent-(.+)\.json$/.exec(name)?.[1]).filter(Boolean);
  Object.entries(SCRIPT_REVIEWERS).filter(([agent]) => !answered.includes(agent))
    .forEach(([agent, command]) => fail(`the deterministic reviewer did not run: ${command} writes agent-${agent}.json`));
  expectedAgents(env).filter(agent => !answered.includes(agent))
    .forEach(agent => fail(`no answer from ${agent}: spawn it with prompt-${agent}.md, then run collect-findings.js to write agent-${agent}.json`));
  for (const agent of answered) {
    try {
      if (!Array.isArray(JSON.parse(fs.readFileSync(path.join(assets, `agent-${agent}.json`), 'utf8')))) throw new Error('not an array');
    } catch {
      fail(`agent-${agent}.json is not the JSON array ${agent} returned`);
    }
    if (!SCRIPT_REVIEWERS[agent] && !has(`prompt-${agent}.md`)) fail(`${agent} answered without prompt-${agent}.md: build its prompt with build-agent-prompt.js`);
  }
  const used = report.split(marker('agents'))[1]?.split(/<\/(?:ul|ol|p|div|section)>/)[0] ?? '';
  answered.filter(agent => !used.includes(agent)).forEach(agent => fail(`the report's agents list does not name ${agent}, which answered`));
  if (has('spec.md') && !has('prompt-spec-agent.md')) fail('there is a spec.md but no Spec agent ran: build-agent-prompt.js --all builds its prompt');
  if (has('prompt-spec-agent.md') && !has('spec-findings.json')) fail('the Spec agent had a prompt but its answer is not in spec-findings.json');
}

/** The final wording of every Standards and Spec finding meets the checkable Comment Style rules */
function checkVoice(env, fail) {
  const files = [env.FINDINGS_FILE, path.join(env.ASSETS_DIR, 'spec-findings.json')].filter(file => file && fs.existsSync(file));
  files.forEach(file => JSON.parse(fs.readFileSync(file, 'utf8')).forEach((finding, index) => voiceProblems(finding)
    .forEach(problem => fail(`finding ${index + 1} in ${path.basename(file)} ${problem} (review-base Comment Style; redo its Voice Pass)`))));
}

function checkPayload(assets, fail) {
  const file = path.join(assets, 'review_payload.json');
  if (!fs.existsSync(file)) return;
  const text = fs.readFileSync(file);
  const hashFile = path.join(assets, 'review_payload.sha256');
  const recorded = fs.existsSync(hashFile) ? fs.readFileSync(hashFile, 'utf8').trim() : '';
  if (recorded !== crypto.createHash('sha256').update(text).digest('hex')) {
    fail('review_payload.json is not what prepare-pending-review.sh built: run the script again, never edit the payload');
  }
  const payload = JSON.parse(text);
  const bodies = [...(payload.comments ?? []).map(comment => comment.body), ...String(payload.body ?? '').split('\n').map(line => line.replace(/^- /, ''))];
  if (bodies.some(body => PREFIX_AT_START.test(body ?? ''))) fail('a payload comment starts with a prefix such as [Blocker]: prefixes live only in the report');
  if ([payload.body, ...(payload.comments ?? []).map(comment => comment.body)].some(body => AI_SIGNATURE.test(body ?? ''))) fail('a payload comment carries an AI attribution or Co-authored-by line: remove it from the finding and build the payload again');
}

function main([envFile]) {
  if (!envFile || !fs.existsSync(envFile)) {
    console.error('Usage: check-review-run.js <REVIEW_ENV>');
    process.exit(64);
  }
  const env = readEnv(envFile);
  const fails = [];
  const fail = message => fails.push(message);
  const report = checkReport(env, fail);
  checkAgents(env, report, fail);
  checkVoice(env, fail);
  if (env.MODE === 'github') checkPayload(env.ASSETS_DIR, fail);
  fails.forEach(message => console.log(`FAIL ${message}`));
  console.log(fails.length ? `Run check: ${fails.length} FAIL` : 'Run check: PASS');
  process.exit(fails.length ? 1 : 0);
}

main(process.argv.slice(2));
