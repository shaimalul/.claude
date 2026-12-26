/**
 * HK-ES: evaluate-session.js - continuous learning detector.
 * Contract: Stop hook, advisory only. Never blocks, always exits 0.
 */

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert');
const path = require('path');

const { runHook } = require('../../lib/hook-harness');
const { createSandbox } = require('../../lib/sandbox');
const { stop } = require('../../lib/hook-payload');
const { writeTranscript, triggerText, exclusionText } = require('../../lib/transcript-fixture');

const HOOK = path.join(__dirname, '..', 'evaluate-session.js');

describe('HK-ES evaluate-session', () => {
  let sandbox;

  before(() => {
    sandbox = createSandbox();
  });
  after(() => sandbox.cleanup());

  let sessionCount = 0;
  /** Run the hook with the transcript path on stdin, as a fresh session unless one is given. */
  const runBoth = (transcriptPath, sessionId = `session-${(sessionCount += 1)}`) =>
    runHook(HOOK, {
      stdin: stop('', { transcript_path: transcriptPath, session_id: sessionId }),
      env: sandbox.env,
    });

  test('HK-ES-01 recommends extraction on a long session with several triggers', async () => {
    const transcript = writeTranscript(sandbox.home, {
      userMessages: 12,
      extraText: triggerText(4),
    });
    const { code, stderr } = await runBoth(transcript);

    assert.strictEqual(code, 0, 'advisory hook must never block');
    assert.match(stderr, /RECOMMENDED: Run \/extract-learning/);
  });

  // Exit-0 stderr never reaches the user; only a stdout systemMessage is shown.
  test('HK-ES-10 shows the recommendation to the user as a systemMessage', async () => {
    const transcript = writeTranscript(sandbox.home, { userMessages: 12, extraText: triggerText(4) });
    const { json } = await runBoth(transcript);

    assert.match(json?.systemMessage ?? '', /\/extract-learning/);
  });

  test('HK-ES-11 writes nothing to stdout for a routine session', async () => {
    const transcript = writeTranscript(sandbox.home, { userMessages: 12 });
    const { stdout } = await runBoth(transcript);

    assert.strictEqual(stdout.trim(), '');
  });

  test('HK-ES-02 only weakly suggests when score is below threshold', async () => {
    const transcript = writeTranscript(sandbox.home, {
      userMessages: 12,
      extraText: triggerText(1),
    });
    const { stderr } = await runBoth(transcript);

    assert.match(stderr, /Consider \/extract-learning/);
    assert.doesNotMatch(stderr, /RECOMMENDED/);
  });

  test('HK-ES-03 exclusions cancel triggers out', async () => {
    const transcript = writeTranscript(sandbox.home, {
      userMessages: 12,
      extraText: `${triggerText(3)}. ${exclusionText(4)}`,
    });
    const { stderr } = await runBoth(transcript);

    assert.doesNotMatch(stderr, /RECOMMENDED/);
  });

  test('HK-ES-04 stays silent on a routine session with no triggers', async () => {
    const transcript = writeTranscript(sandbox.home, { userMessages: 12 });
    const { stderr } = await runBoth(transcript);

    assert.match(stderr, /Session appears routine/);
  });

  test('HK-ES-05 skips sessions shorter than the minimum', async () => {
    const transcript = writeTranscript(sandbox.home, {
      userMessages: 4,
      extraText: triggerText(4),
    });
    const { code, stderr } = await runBoth(transcript);

    assert.strictEqual(code, 0);
    assert.match(stderr, /Session too short \(4 messages\)/);
  });

  test('HK-ES-06 exits quietly when no transcript exists', async () => {
    const { code, stderr } = await runHook(HOOK, { stdin: stop(''), env: sandbox.env });

    assert.strictEqual(code, 0);
    assert.strictEqual(stderr.trim(), '');
  });

  test('HK-ES-07 tolerates a missing transcript file without crashing', async () => {
    const missing = path.join(sandbox.home, 'does-not-exist.jsonl');
    const { code } = await runBoth(missing);

    assert.strictEqual(code, 0);
  });

  // D-01 regression proof: transcript_path is a stdin field, not an env var.
  test('HK-ES-08 scores using transcript_path from stdin alone', async () => {
    const transcript = writeTranscript(sandbox.home, {
      userMessages: 12,
      extraText: triggerText(4),
    });
    const { stderr } = await runHook(HOOK, {
      stdin: stop('', { transcript_path: transcript }),
      env: sandbox.env,
    });

    assert.match(stderr, /RECOMMENDED: Run \/extract-learning/);
  });

  // An event log has `user.message` and `tool.execution_complete`, never `"type":"user"`.
  // Counting only `"type":"user"` scored every such session as too short.
  test('HK-ES-09 scores an event-log transcript where one prompt drives many tool calls', async () => {
    const transcript = writeTranscript(sandbox.home, {
      format: 'events',
      userMessages: 1,
      toolResults: 11,
      extraText: triggerText(4),
    });
    const { code, stderr } = await runBoth(transcript);

    assert.strictEqual(code, 0);
    assert.match(stderr, /Session analysis: 12 messages/);
    assert.match(stderr, /RECOMMENDED: Run \/extract-learning/);
  });

  // Reading a skill or a hook file pulls trigger phrases into tool output; only what the agent said counts.
  test('HK-ES-12 ignores trigger phrases that only appear in tool output', async () => {
    const transcript = writeTranscript(sandbox.home, { format: 'events', toolResults: 11, toolText: triggerText(5) });
    const { stdout, stderr } = await runBoth(transcript);

    assert.strictEqual(stdout.trim(), '');
    assert.doesNotMatch(stderr, /RECOMMENDED/);
  });

  test('HK-ES-13 scores only the latest assistant messages', async () => {
    const routine = Array.from({ length: 20 }, (_, i) => `step ${i + 1} done`);
    const transcript = writeTranscript(sandbox.home, { userMessages: 12, assistantTexts: [triggerText(5), ...routine] });
    const { stderr } = await runBoth(transcript);

    assert.doesNotMatch(stderr, /RECOMMENDED/);
  });

  // Stop fires after every turn; one reminder per session is enough.
  test('HK-ES-14 recommends at most once per session', async () => {
    const transcript = writeTranscript(sandbox.home, { userMessages: 12, extraText: triggerText(4) });
    const first = await runBoth(transcript, 'same-session');
    const second = await runBoth(transcript, 'same-session');

    assert.match(first.json?.systemMessage ?? '', /\/extract-learning/);
    assert.strictEqual(second.stdout.trim(), '');
    assert.strictEqual(second.code, 0);
  });

  test('HK-ES-15 still skips a short event-log session', async () => {
    const transcript = writeTranscript(sandbox.home, { format: 'events', userMessages: 1, toolResults: 3 });
    const { stderr } = await runBoth(transcript);

    assert.match(stderr, /Session too short \(4 messages\)/);
  });
});
