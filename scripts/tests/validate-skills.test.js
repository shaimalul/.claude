/**
 * SK: per-file validation of every SKILL.md against the Claude Code skill
 * contract: https://code.claude.com/docs/en/skills
 *
 * A skill whose `name` mismatches its directory, carries invalid characters, or
 * overruns the length caps is dropped silently - no error, it simply never
 * appears. These tests are the only warning you get.
 */

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');

const { parseFrontmatter, KEBAB_RE } = require('../lib/skill-frontmatter');
const { listSkills } = require('../lib/config-inventory');

const LINE_WARN_THRESHOLD = 500;
const NAME_MAX = 64;
const DESCRIPTION_MAX = 1024;
const SUPPORTED_KEYS = new Set([
  'name',
  'description',
  'argument-hint',
  'user-invocable',
  'disable-model-invocation',
  'context',
  'agent',
  'allowed-tools',
  'disallowed-tools',
  'model',
  'effort',
  'hooks',
  'paths',
  'when_to_use',
]);

const skills = listSkills();

describe('SK skill definitions', () => {
  test('SK-01 at least one skill is discovered', () => {
    assert.ok(skills.length > 0, 'no skills found');
  });

  skills.forEach(skill => {
    describe(`skills/${skill.dirName}`, () => {
      const lines = fs.readFileSync(skill.path, 'utf8').split('\n');
      const parsed = parseFrontmatter(lines);

      test('SK-02 has a terminated frontmatter block', () => {
        assert.ok(parsed, 'file must open with --- and have a closing ---');
      });

      test('SK-03 declares a non-empty description', () => {
        assert.ok(parsed, 'frontmatter required');
        assert.ok(parsed.fields.description, 'description is required and must have content');
      });

      test('SK-04 any declared name is kebab-case', () => {
        assert.ok(parsed, 'frontmatter required');
        const { name } = parsed.fields;
        if (name === undefined) return;
        assert.match(name, KEBAB_RE, `"${name}" is not kebab-case`);
      });

      test('SK-05 has body content after the frontmatter', () => {
        assert.ok(parsed, 'frontmatter required');
        const body = lines.slice(parsed.bodyStart).filter(line => line.trim());
        assert.ok(body.length > 0, 'no content after the closing ---');
      });

      const lineCount = lines[lines.length - 1] === '' ? lines.length - 1 : lines.length;
      const oversized = lineCount > LINE_WARN_THRESHOLD;
      test(
        'SK-06 stays under the length threshold',
        oversized ? { todo: `${lineCount} lines exceeds ${LINE_WARN_THRESHOLD}` } : {},
        () => {
          assert.ok(!oversized);
        }
      );

      test('SK-07 name matches the directory it lives in', () => {
        assert.ok(parsed, 'frontmatter required');
        assert.equal(
          parsed.fields.name,
          skill.dirName,
          'a name that differs from the directory makes the skill fail to load silently'
        );
      });

      test('SK-08 declares only keys the host understands', () => {
        assert.ok(parsed, 'frontmatter required');
        const unsupported = Object.keys(parsed.fields).filter(key => !SUPPORTED_KEYS.has(key));
        assert.deepEqual(unsupported, [], `unsupported frontmatter: ${unsupported.join(', ')}`);
      });

      test('SK-10 a skill Claude loads by itself declares no allowed-tools', () => {
        assert.ok(parsed, 'frontmatter required');
        const userRunsIt = parsed.fields['disable-model-invocation'] === 'true';
        assert.ok(
          userRunsIt || !parsed.fields['allowed-tools'],
          'allowed-tools makes the host ask before Claude loads the skill, so a skill that calls it stops; remove the line'
        );
      });

      test('SK-11 a skill that cites config-authoring gives its full path', () => {
        const text = lines.join('\n');
        assert.ok(
          !text.includes('`config-authoring`') || text.includes('~/.claude/rules/config-authoring.md'),
          'that rule loads only inside ~/.claude, so a skill running in another project cannot see it; say what to do here, or give the path to read'
        );
      });

      test('SK-09 stays within the name and description caps', () => {
        assert.ok(parsed, 'frontmatter required');
        assert.ok(parsed.fields.name.length <= NAME_MAX, `name exceeds ${NAME_MAX} characters`);
        assert.ok(
          parsed.fields.description.length <= DESCRIPTION_MAX,
          `description exceeds ${DESCRIPTION_MAX} characters`
        );
      });
    });
  });
});
