#!/usr/bin/env node
/**
 * Phase 4 of /review: turns each agent's answer into findings. Reads every
 * $ASSETS_DIR/answer-<agent>.md (the agent's answer, written verbatim), cuts off its
 * `## Memory Notes` and saves them to the agent's memory file, checks the JSON against the
 * Agent Output Format, writes agent-<agent>.json (the Spec agent: spec-findings.json),
 * then merges every agent-*.json into $FINDINGS_FILE: findings on the same code become one
 * with the worst prefix and every agent credited, ranked Blocker first.
 *
 * Usage: node collect-findings.js <REVIEW_ENV>
 * Exit: 0 merged, 1 an answer is not valid (each FAIL names the agent to spawn again), 64 usage.
 */

const fs = require('fs');
const path = require('path');
const { readEnv } = require('./read-env');
const { saveNotes } = require('./agent-notes');
const { findingProblem, rank } = require('./findings-format');

const NOTES = /^## Memory Notes[ \t]*$/m;

/** The findings array in an answer, or the reason it has none */
function parseAnswer(text) {
  const json = text.replace(/```(?:json)?/g, '');
  const start = json.indexOf('[');
  const end = json.lastIndexOf(']');
  let findings;
  try {
    findings = JSON.parse(json.slice(start, end + 1));
  } catch {
    return { problem: 'the answer holds no JSON array of findings' };
  }
  if (start === -1 || !Array.isArray(findings)) return { problem: 'the answer holds no JSON array of findings' };
  const problem = findings.map(findingProblem).find(Boolean);
  return problem ? { problem } : { findings: findings.map(({ code_pattern, ...rest }) => (rest.type === 'inline' ? { ...rest, code_pattern } : rest)) };
}

function readAnswers(env) {
  let ok = true;
  fs.readdirSync(env.ASSETS_DIR).map(name => /^answer-(.+)\.md$/.exec(name)?.[1]).filter(Boolean).forEach(agent => {
    const [answer, notes = ''] = fs.readFileSync(path.join(env.ASSETS_DIR, `answer-${agent}.md`), 'utf8').split(NOTES);
    saveNotes(env, agent, notes);
    const { findings, problem } = parseAnswer(answer);
    if (problem) {
      ok = false;
      return console.log(`FAIL ${agent}: ${problem}. Spawn it once more with prompt-${agent}.md; still failing, list it as failed in the report.`);
    }
    const out = agent === 'spec-agent' ? 'spec-findings.json' : `agent-${agent}.json`;
    fs.writeFileSync(path.join(env.ASSETS_DIR, out), `${JSON.stringify(findings, null, 2)}\n`);
  });
  return ok;
}

const sameRegion = (a, b) => a.type === 'inline' && b.type === 'inline' && a.file_path === b.file_path
  && (a.code_pattern.includes(b.code_pattern) || b.code_pattern.includes(a.code_pattern));

/** One finding per region of code: the worst prefix stays, the other comments go to `also` */
function mergeRegions(findings) {
  const merged = [];
  [...findings].sort((a, b) => rank(a) - rank(b)).forEach(finding => {
    const kept = merged.find(other => sameRegion(other, finding));
    if (!kept) return merged.push({ ...finding });
    kept.agents = [...new Set([...kept.agents, ...finding.agents])];
    kept.also = [...(kept.also || []), finding.comment];
    return kept;
  });
  return merged;
}

function main([envFile]) {
  if (!envFile || !fs.existsSync(envFile)) {
    console.error('Usage: collect-findings.js <REVIEW_ENV>');
    process.exit(64);
  }
  const env = readEnv(envFile);
  const ok = readAnswers(env);
  const standards = fs.readdirSync(env.ASSETS_DIR).map(name => /^agent-(.+)\.json$/.exec(name)?.[1]).filter(Boolean)
    .flatMap(agent => JSON.parse(fs.readFileSync(path.join(env.ASSETS_DIR, `agent-${agent}.json`), 'utf8')).map(finding => ({ ...finding, agents: [agent] })));
  const findings = mergeRegions(standards);
  fs.writeFileSync(env.FINDINGS_FILE, `${JSON.stringify(findings, null, 2)}\n`);
  console.log(`${findings.length} Standards finding(s) in ${env.FINDINGS_FILE}`);
  process.exit(ok ? 0 : 1);
}

main(process.argv.slice(2));
