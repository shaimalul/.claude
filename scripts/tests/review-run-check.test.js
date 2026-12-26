/**
 * CR: review's check-review-run.js holds a finished run to the review's Enforced line from its files:
 * the report fragment and its built page are in the assets folder, every always-run agent
 * answered through a built prompt, the report names every agent, and a payload carries no
 * prefix and no hand edit.
 */

const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { CONFIG_DIR } = require('../lib/config-inventory');

const SCRIPT = path.join(CONFIG_DIR, 'skills', 'review', 'scripts', 'check-review-run.js');
const ALWAYS = ['security-agent', 'architect-agent', 'bug-finder-agent'];
const FRAGMENT = 'review-report.content.html';
const PAGE = 'review-report.html';
const ROWS = [
  '<li class="key" data-line="4"><span class="num">1</span><div class="say" data-copy="Copy comment"><p>[Blocker] the rate is defined twice</p></div></li>',
  '<li data-line="9"><span class="num">2</span><div class="say" data-copy="Copy comment"><p>[Suggestion] a smaller helper reads better</p></div></li>',
];
const REPORT = [
  '<!--title: Review: sample -->',
  '<dd data-part="result">Request changes</dd>',
  '<ul data-part="agents">',
  ...ALWAYS.map(agent => `<li>${agent}</li>`),
  '<li>lint</li>',
  '</ul>',
  `<section data-part="standards"><ol class="fl">${ROWS.join('')}</ol></section>`,
  '<section data-part="spec"><p class="intro">No spec available. The Spec axis was skipped.</p></section>',
].join('\n');
const GITHUB_BOX = '<div class="box"><h3>Pending review not posted yet</h3><p>Waiting for your answer in chat.</p></div>';

let assets;
let env;
const put = (name, body) => fs.writeFileSync(path.join(assets, name), typeof body === 'string' ? body : JSON.stringify(body));
const answered = agent => {
  put(`prompt-${agent}.md`, 'prompt');
  put(`agent-${agent}.json`, []);
};
const payload = body => {
  const text = JSON.stringify({ commit_id: 'abc', body: '', comments: [{ path: 'a.ts', line: 1, side: 'RIGHT', body }] });
  put('review_payload.json', text);
  put('review_payload.sha256', crypto.createHash('sha256').update(text).digest('hex'));
};
const check = () => spawnSync('node', [SCRIPT, env], { encoding: 'utf8' });

describe('CR check-review-run.js', () => {
  beforeEach(() => {
    assets = fs.mkdtempSync(path.join(os.tmpdir(), 'review-run-'));
    env = path.join(assets, 'review.env');
    fs.writeFileSync(env, `MODE=local\nASSETS_DIR='${assets}'\n`);
    ALWAYS.forEach(answered);
    put('agent-lint.json', []);
    put(FRAGMENT, REPORT);
    put(PAGE, '<!doctype html><title>built</title>');
  });

  afterEach(() => {
    fs.rmSync(assets, { recursive: true, force: true });
  });

  test('CR-01 a complete local run passes', () => {
    const result = check();

    assert.equal(result.status, 0, result.stdout);
    assert.match(result.stdout, /Run check: PASS/);
  });

  test('CR-11 a run where the deterministic reviewer did not run fails and names its script', () => {
    fs.rmSync(path.join(assets, 'agent-lint.json'));
    const result = check();
    assert.equal(result.status, 1);
    assert.match(result.stdout, /lint-findings\.js/);
  });

  test('CR-02 a run with no report in the assets folder fails and says where it goes', () => {
    fs.rmSync(path.join(assets, FRAGMENT));

    const result = check();

    assert.equal(result.status, 1);
    assert.ok(result.stdout.includes(path.join(assets, FRAGMENT)));
  });

  test('CR-03 a missing always-run agent answer fails and names the agent', () => {
    fs.rmSync(path.join(assets, 'agent-bug-finder-agent.json'));

    const result = check();

    assert.equal(result.status, 1);
    assert.match(result.stdout, /FAIL.*bug-finder-agent/);
  });

  test('CR-04 an agent answer with no built prompt fails, since its prompt was written by hand', () => {
    fs.rmSync(path.join(assets, 'prompt-architect-agent.md'));

    assert.match(check().stdout, /FAIL.*prompt-architect-agent\.md/);
  });

  test('CR-05 an agent that answered but is missing from the report agents list fails', () => {
    answered('backend-agent');

    const result = check();

    assert.equal(result.status, 1);
    assert.match(result.stdout, /FAIL.*agents list.*backend-agent/);
  });

  test('CR-06 a GitHub payload body that starts with a prefix fails', () => {
    fs.appendFileSync(env, 'MODE=github\n');
    put(FRAGMENT, REPORT + GITHUB_BOX);
    payload('[Blocker] undefined when no code was applied');

    assert.match(check().stdout, /FAIL.*prefix/);
  });

  test('CR-07 a GitHub payload edited after the script built it fails', () => {
    fs.appendFileSync(env, 'MODE=github\n');
    put(FRAGMENT, REPORT + GITHUB_BOX);
    payload('undefined when no code was applied');
    put('review_payload.json', JSON.stringify({ commit_id: 'abc', body: 'hand edit', comments: [] }));

    assert.match(check().stdout, /FAIL.*prepare-pending-review\.sh/);
  });

  test('CR-08 a Spec prompt with no spec findings fails', () => {
    put('prompt-spec-agent.md', 'spec prompt');

    assert.match(check().stdout, /FAIL.*spec-findings\.json/);
  });

  test('CR-09 a report fragment that was never built into its page fails and names the build script', () => {
    fs.rmSync(path.join(assets, PAGE));

    const result = check();

    assert.equal(result.status, 1);
    assert.match(result.stdout, /FAIL.*build-report\.js/);
  });

  test('CR-10 a report fragment missing a required part fails and names the part', () => {
    put(FRAGMENT, REPORT.replace('data-part="spec"', ''));

    assert.match(check().stdout, /FAIL.*data-part="spec"/);
  });

  test('CR-12 an agent the routing table routes a changed file to must answer', () => {
    put('changed.txt', 'src/Cart.tsx\n');
    fs.appendFileSync(env, `CHANGED_FILES_FILE='${path.join(assets, 'changed.txt')}'\n`);

    assert.match(check().stdout, /FAIL no answer from frontend-agent/);
  });

  test('CR-13 a run with a spec but no Spec agent fails', () => {
    put('spec.md', 'Users can see their order history.');

    assert.match(check().stdout, /FAIL .*spec\.md.*Spec agent/);
  });

  test('CR-14 a run with no spec says so in the Spec part', () => {
    put(FRAGMENT, REPORT.replace('No spec available. The Spec axis was skipped.', ''));

    assert.match(check().stdout, /FAIL .*No spec available/);
  });

  test('CR-15 the Result is one of the three results the template allows', () => {
    put(FRAGMENT, REPORT.replace('>Request changes<', '>LGTM<'));

    assert.match(check().stdout, /FAIL .*Approve \| Request changes \| Needs discussion/);
  });

  test('CR-16 Standards rows run in prefix order and each comment starts with its prefix', () => {
    put(FRAGMENT, REPORT.replace(ROWS[0] + ROWS[1], ROWS[1] + ROWS[0]));
    assert.match(check().stdout, /FAIL .*prefix order/);

    put(FRAGMENT, REPORT.replace('[Suggestion] a smaller', 'a smaller'));
    assert.match(check().stdout, /FAIL .*row 2 .*prefix/);
  });

  test('CR-17 a Blocker row is marked class="key"', () => {
    put(FRAGMENT, REPORT.replace('<li class="key"', '<li'));

    assert.match(check().stdout, /FAIL .*row 1 .*class="key"/);
  });

  test('CR-18 a GitHub report carries a pending review box with a known state', () => {
    fs.appendFileSync(env, 'MODE=github\n');

    assert.match(check().stdout, /FAIL .*Pending Review States/);
    put(FRAGMENT, REPORT + GITHUB_BOX);
    assert.equal(check().status, 0, check().stdout);
  });

  test('CR-19 a GitHub payload that signs a comment as AI-written fails', () => {
    fs.appendFileSync(env, 'MODE=github\n');
    put(FRAGMENT, REPORT + GITHUB_BOX);
    payload('undefined when no code was applied\n\nGenerated by Copilot');

    assert.match(check().stdout, /FAIL .*AI attribution/);
  });

  test('CR-20 a finding comment after the Voice Pass ends without a period, has no Why:/Suggestion: sections, and does not name its own file', () => {
    fs.appendFileSync(env, `FINDINGS_FILE='${path.join(assets, 'findings.json')}'\n`);
    const finding = comment => ({ type: 'inline', prefix: '[Blocker]', file_path: 'src/services/userService.ts', code_pattern: 'as User', comment });
    put('findings.json', [finding('the cast skips the check, can we use a guard?')]);
    assert.equal(check().status, 0, check().stdout);

    put('findings.json', [finding('The cast in userService.ts skips the check.'), finding('cast skips the check\nWhy: runtime crash')]);
    const out = check().stdout;
    assert.match(out, /FAIL finding 1 .*period/);
    assert.match(out, /FAIL finding 1 .*userService\.ts/);
    assert.match(out, /FAIL finding 2 .*Why:/);
  });
});
