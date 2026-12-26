/**
 * WR: the writing skills' draft checkers. Each one reads the text an agent drafts
 * for a person (a Slack message, a PR body) and names every mechanical AI Tell.
 */

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const SKILLS = path.join(__dirname, '..', '..', '..', 'skills');
const { checkText } = require(path.join(SKILLS, 'text-writer-base', 'scripts', 'check-text'));

const rulesOf = (text, options) => checkText(text, options).map(problem => `${problem.line} ${problem.ruleId}`);
const run = (script, args, input) => spawnSync('node', [path.join(SKILLS, script), ...args], { encoding: 'utf8', input });

describe('WR text-writer-base check-text', () => {
  test('flags the words the Word Swaps table replaces, with the swap', () => {
    const problems = checkText('We utilize a robust cache in order to facilitate reads.');
    assert.deepEqual(problems.map(problem => problem.ruleId), ['tw/word-swap', 'tw/word-swap', 'tw/word-swap', 'tw/word-swap']);
    assert.match(problems[0].message, /"utilize".*use/);
  });

  test('flags em and en dashes, AI openers and closers, hedges, and summary lines', () => {
    assert.deepEqual(rulesOf([
      'Great question! The fix is in — see the diff.',
      "It's worth noting the job only warns.",
      'Let me know if you have any questions!',
      'TL;DR it works.',
      'Consider moving it. You could consider adding a test.',
    ].join('\n')), ['1 tw/ai-phrase', '1 tw/dash', '2 tw/ai-phrase', '3 tw/ai-phrase', '4 tw/ai-phrase', '5 tw/ai-phrase', '5 tw/ai-phrase']);
  });

  test('flags bold labels, mini-heading labels, emojis, and skill jargon', () => {
    assert.deepEqual(rulesOf([
      '**Context:** the job failed.',
      'Root cause: the key had no tenant id.',
      'Shipped 🎉 :tada:',
      'The BLAST RADIUS is small and the verdict is yes.',
    ].join('\n')), ['1 tw/label', '2 tw/label', '3 tw/emoji', '3 tw/emoji', '4 tw/jargon', '4 tw/jargon']);
  });

  test('flags "not just X, but Y" and a sentence over 30 words', () => {
    const long = Array.from({ length: 31 }, (_, index) => `w${index}`).join(' ');
    assert.deepEqual(rulesOf(`This is not just a fix, but a new model.\n${long}.`), ['1 tw/ai-phrase', '2 tw/long-sentence']);
  });

  test('skips code spans, fenced code, and URLs', () => {
    assert.deepEqual(rulesOf([
      'Run `npm run leverage -- --robust` first.',
      '```bash',
      'utilize — robust',
      '```',
      'See https://example.com/ensure-robust-seamless-flow for it.',
    ].join('\n')), []);
  });

  test('passes plain, human text', () => {
    assert.deepEqual(rulesOf([
      'Found it. The cache key was missing the tenant id, so some users saw old data.',
      "I'll push a fix today. Is the old key used anywhere else, e.g. in the export job?",
      'Did we consider a segmented variant there?',
    ].join('\n')), []);
  });

  test('the CLI reads stdin, prints line, rule and fix, and exits 1 on a hit and 0 when clean', () => {
    const bad = run('text-writer-base/scripts/check-text.js', ['-'], 'We leverage it.\n');
    assert.equal(bad.status, 1);
    assert.match(bad.stdout, /^1 tw\/word-swap /m);
    const good = run('text-writer-base/scripts/check-text.js', ['-'], 'We use it.\n');
    assert.equal(good.status, 0, good.stdout);
  });
});

const { checkMessage } = require(path.join(SKILLS, 'message-writer', 'scripts', 'check-message'));
const messageRules = (text, channel) => checkMessage(text, channel).map(problem => `${problem.line} ${problem.ruleId}`);

describe('WR message-writer check-message', () => {
  test('a Slack message over four sentences, or two on one line, is flagged', () => {
    const text = ['Heads up, the job is live.', 'It checks versions. It only warns.', 'Your CI stays green.', 'Ping me with problems.'].join('\n');
    assert.deepEqual(messageRules(text, 'slack'), ['1 mw/length', '2 mw/sentence-per-line']);
  });

  test('a thread reply or PR comment over two sentences is flagged; list items do not count', () => {
    assert.deepEqual(messageRules('yes, merged.\nit ships today.\nping me.', 'thread'), ['1 mw/length']);
    assert.deepEqual(messageRules('Can this use the constant?\n- one\n- two\n- three', 'pr-comment'), []);
  });

  test('a plain-text channel flags markdown: headings, bold, links, and hyphen bullets', () => {
    const text = ['# Update', 'See [the run](https://ci.example.com/1).', 'It **only** warns:', '- react', '- MUI'].join('\n');
    assert.deepEqual(messageRules(text, 'slack'), ['1 mw/markdown', '2 mw/markdown', '3 mw/markdown', '4 mw/bullet', '5 mw/bullet']);
  });

  test('a PR comment flags the Slack bullet, and allows markdown links and two sentences on a line', () => {
    assert.deepEqual(messageRules('Is it [green](https://ci.example.com/1)? It ran once.\n• react', 'pr-comment'), ['2 mw/bullet']);
  });

  test('an email skips its greeting and sign-off when counting, and the voice checks still run', () => {
    const body = ['Hi Dana,', '', 'The export is fixed.', 'It ran clean last night.', 'I added a test.', 'Old files stay as they are.', 'Next run is Monday.', '', 'Robin'];
    assert.deepEqual(messageRules(body.join('\n'), 'email'), []);
    assert.deepEqual(messageRules('Hi,\nWe leverage it.', 'email'), ['2 tw/word-swap']);
  });

  test('a gendered pronoun is flagged, unless the user wrote it', () => {
    const draft = "Don't merge until she's done.";
    assert.deepEqual(messageRules(draft, 'slack'), ['1 mw/guessed-gender']);
    assert.deepEqual(messageRules('Ask Dana about her PR and his branch.', 'slack'), ['1 mw/guessed-gender']);
    assert.deepEqual(messageRules('Then they merge the theme. The other header stays.', 'thread').filter(hit => /gender/.test(hit)), []);
    const allowed = run('message-writer/scripts/check-message.js', ['--channel=slack', '--pronouns-given', '-'], draft);
    assert.equal(allowed.status, 0, allowed.stdout);
  });

  test('the CLI refuses an unknown channel and lists the known ones', () => {
    const result = run('message-writer/scripts/check-message.js', ['--channel=fax', '-'], 'hi');
    assert.equal(result.status, 2);
    assert.match(result.stderr, /slack, thread, pr-comment, pr-reply, jira, email/);
  });
});

// Daily-task drafts: each bad draft raises every rule its expect.json names; its good twin raises none
const FIXTURES = path.join(__dirname, 'writing-fixtures');
const CHECKERS = {
  'text-writer-base': 'text-writer-base/scripts/check-text.js',
  'message-writer': 'message-writer/scripts/check-message.js',
  'pr-description': 'pr-description/scripts/check-pr-body.js',
};

describe('WR daily-task drafts', () => {
  Object.entries(CHECKERS).forEach(([skill, script]) => {
    const expected = JSON.parse(fs.readFileSync(path.join(FIXTURES, skill, 'expect.json'), 'utf8'));
    Object.entries(expected).forEach(([bad, { args, rules }]) => {
      test(`${skill} ${bad} raises ${rules.join(', ')}, and its good twin is clean`, () => {
        const raised = run(script, [...args, path.join(FIXTURES, skill, bad)]).stdout;
        assert.deepEqual(rules.filter(rule => !raised.includes(` ${rule} `)), [], raised);
        const good = run(script, [...args, path.join(FIXTURES, skill, bad.replace(/^bad\//, 'good/'))]);
        assert.equal(good.status, 0, good.stdout);
      });
    });
  });
});
