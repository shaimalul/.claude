/**
 * HK-GC: git-guardrails.js - round 3 bypasses and false positives.
 * Line continuations, short git flags, gh repo flags, interpreter heredocs,
 * every commit-making git verb, and AWS and gh api reads that must not block.
 */

const { test, describe } = require('node:test');
const assert = require('node:assert');
const path = require('path');

const { runHook } = require('../../lib/hook-harness');
const { preToolUse } = require('../../lib/hook-payload');

const HOOK = path.join(__dirname, '..', 'git-guardrails.js');

const runShell = command => runHook(HOOK, { stdin: preToolUse('Bash', { command }) });
const decisionOf = result => result.json?.hookSpecificOutput?.permissionDecision;
const label = command => command.split('\n').join(' / ');

const DENIED = [
  'git \\\nreset --hard',
  'git -P reset --hard',
  'git -p reset --hard',
  "python3 - <<'EOF'\nimport os\nos.system(\"git reset --hard\")\nEOF",
  'aws dynamodb delete-table --table-name orders',
  'aws ec2 terminate-instances --instance-ids i-1',
  'aws s3 rm s3://bucket/key',
];

const ASKED = [
  'gh -R o/r pr close 1',
  'gh pr --repo o/r close 1',
  'gh api repos/o/r/pulls/1/reviews \\\n  --method POST -f event=APPROVE',
  "gh api graphql -f query='mutation { addStar(input: {}) { clientMutationId } }'",
  'git merge feature',
  'git cherry-pick abc123',
  'git revert abc123',
  'git am < fix.patch',
];

const READS = [
  'aws s3 ls s3://b/to-delete/',
  'aws logs tail /aws/lambda/delete-user',
  'aws dynamodb describe-table --table-name user-remove-queue',
  "gh api graphql -f query='query { viewer { login } }'",
  'gh api -X GET repos/o/r/pulls -f per_page=100',
];

describe('HK-GC git-guardrails round 3 cases', () => {
  DENIED.forEach((command, index) => {
    test(`HK-GC-0${index + 1} denies: ${label(command)}`, async () => {
      assert.strictEqual((await runShell(command)).code, 2);
    });
  });

  ASKED.forEach((command, index) => {
    test(`HK-GC-${11 + index} asks before: ${label(command)}`, async () => {
      const result = await runShell(command);
      assert.strictEqual(result.code, 0);
      assert.strictEqual(decisionOf(result), 'ask');
    });
  });

  READS.forEach((command, index) => {
    test(`HK-GC-${21 + index} lets a read run: ${command}`, async () => {
      const result = await runShell(command);
      assert.strictEqual(result.code, 0);
      assert.strictEqual(decisionOf(result), undefined);
    });
  });
});
