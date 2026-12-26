/**
 * RPP: review-base's prepare-pending-review.sh turns merged findings into ONE
 * pending-review payload: lines resolved from code_pattern, links added, and
 * the comment text alone in every body, never a severity prefix.
 */

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { CONFIG_DIR } = require('../lib/config-inventory');

const SCRIPT = path.join(CONFIG_DIR, 'skills', 'review-base', 'scripts', 'prepare-pending-review.sh');
const PREFIX = /^\s*\[(Blocker|Nice to have|Suggestion|Need to check|Question)\]/;
const DIFF = [
  'diff --git a/src/cart.ts b/src/cart.ts',
  '--- a/src/cart.ts',
  '+++ b/src/cart.ts',
  '@@ -10,2 +10,4 @@',
  ' const items = [];',
  '+const total = items.reduce(sum, 0);',
  '+const discount = order.discount;',
  ' export { items };',
  '',
].join('\n');
const FINDINGS = [
  { type: 'inline', prefix: '[Blocker]', file_path: 'src/cart.ts', code_pattern: 'order.discount', comment: 'undefined when no code was applied' },
  { type: 'inline', prefix: '[Suggestion]', file_path: 'src/cart.ts', code_pattern: 'items.reduce(sum, 0)', comment: '[Suggestion] same sum lives in checkout too' },
  { type: 'general', prefix: '[Question]', comment: '[Question] do all services round the same way?' },
  { type: 'general', prefix: '[Suggestion]', comment: 'Two gaps:\n- no smoke run\n- no evals\n\nAdd both before rollout.' },
];

let assets;
let run;
const payload = () => JSON.parse(fs.readFileSync(path.join(assets, 'review_payload.json'), 'utf8'));

describe('RPP prepare-pending-review.sh', () => {
  before(() => {
    assets = fs.mkdtempSync(path.join(os.tmpdir(), 'review-assets-'));
    fs.mkdirSync(path.join(assets, 'diffs'));
    fs.writeFileSync(path.join(assets, 'diffs', 'src_cart.ts.diff'), DIFF);
    fs.writeFileSync(path.join(assets, 'findings.json'), JSON.stringify(FINDINGS));
    const env = [
      `ASSETS_DIR="${assets}"`,
      `DIFFS_DIR="${assets}/diffs"`,
      `FINDINGS_FILE="${assets}/findings.json"`,
      'REPO="acme/shop"',
      'PR_NUMBER="7"',
      'HEAD_SHA="abc123"',
    ].join('\n');
    fs.writeFileSync(path.join(assets, 'review.env'), `${env}\n`);
    run = spawnSync('bash', [SCRIPT, path.join(assets, 'review.env')], { encoding: 'utf8' });
  });

  after(() => {
    fs.rmSync(assets, { recursive: true, force: true });
  });

  test('RPP-01 builds the payload and says so', () => {
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /Review payload ready: .*review_payload\.json \(2 inline comment\(s\)\)/);
  });

  test('RPP-02 resolves each inline comment to the + line its code_pattern sits on', () => {
    const lines = Object.fromEntries(payload().comments.map(comment => [comment.body, comment.line]));

    assert.equal(lines['undefined when no code was applied'], 12);
    assert.equal(lines['same sum lives in checkout too'], 11);
  });

  test('RPP-03 never posts a severity prefix, even one that leaked into the comment text', () => {
    const { comments, body } = payload();

    comments.forEach(comment => assert.doesNotMatch(comment.body, PREFIX));
    body.split('\n').forEach(line => assert.doesNotMatch(line.replace(/^- /, ''), PREFIX));
    assert.match(body, /do all services round the same way\?/);
  });

  test('RPP-08 keeps the list and paragraphs of a general comment nested under its own bullet', () => {
    assert.ok(payload().body.includes('- Two gaps:\n  - no smoke run\n  - no evals\n\n  Add both before rollout.'), payload().body);
  });

  test('RPP-04 leaves the review pending: commit pinned, no event', () => {
    const result = payload();

    assert.equal(result.commit_id, 'abc123');
    assert.equal(result.event, undefined);
  });

  test('RPP-07 records the payload hash, so a hand edit after the script shows', () => {
    const text = fs.readFileSync(path.join(assets, 'review_payload.json'));
    const recorded = fs.readFileSync(path.join(assets, 'review_payload.sha256'), 'utf8').trim();

    assert.equal(recorded, require('crypto').createHash('sha256').update(text).digest('hex'));
  });

  test('RPP-05 gives each inline finding a link to its line for the report', () => {
    const findings = JSON.parse(fs.readFileSync(path.join(assets, 'findings.json'), 'utf8'));
    const inline = findings.filter(finding => finding.type === 'inline');

    inline.forEach(finding => assert.match(finding.link, /^https:\/\/github\.com\/acme\/shop\/pull\/7\/files#diff-[0-9a-f]{64}R1[12]$/));
  });

  test('RPP-09 a single general comment keeps every line, not only its first', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'review-assets-'));
    fs.mkdirSync(path.join(dir, 'diffs'));
    fs.writeFileSync(path.join(dir, 'findings.json'), JSON.stringify([FINDINGS[3]]));
    fs.writeFileSync(path.join(dir, 'review.env'), `ASSETS_DIR="${dir}"\nDIFFS_DIR="${dir}/diffs"\nFINDINGS_FILE="${dir}/findings.json"\nREPO="acme/shop"\nPR_NUMBER="7"\nHEAD_SHA="abc123"\n`);

    const result = spawnSync('bash', [SCRIPT, path.join(dir, 'review.env')], { encoding: 'utf8' });
    const { body } = JSON.parse(fs.readFileSync(path.join(dir, 'review_payload.json'), 'utf8'));
    fs.rmSync(dir, { recursive: true, force: true });

    assert.equal(result.status, 0, result.stderr);
    assert.equal(body, 'Thanks, one comment:\n\nTwo gaps:\n- no smoke run\n- no evals\n\nAdd both before rollout.');
  });

  test('RPP-06 exits 64 with usage when no env file is given', () => {
    const result = spawnSync('bash', [SCRIPT], { encoding: 'utf8' });

    assert.equal(result.status, 64);
    assert.match(result.stderr, /Usage/);
  });
});
