/**
 * Markdown rules for skill mechanics (writing-for-agents): how long a SKILL.md
 * may grow, the trigger a model-invocable description needs, and loads that
 * must name a skill a skill can load.
 */

const { parseFrontmatter } = require('../lib/skill-frontmatter');
const { listSkills } = require('../lib/config-inventory');

const MAX_SKILL_LINES = 250;
const SKILL_FILE = /^skills\/[^/]+\/SKILL\.md$/;
const TRIGGER = /\bUse (?:it |this |proactively )?(?:when|whenever|for|on|to|after|before|while|in)\b/i;
const SKILL_REF = /\b(?:[Ll]oad(?:s|ing|ed)?(?: the)?|Extends:)\s+`\/?([a-z0-9-]+)`/g;

let skills = null;
/** Skill name -> whether only the user can start it; read once per process */
function knownSkills() {
  skills ??= new Map(listSkills().map(skill => [skill.dirName, skill.frontmatter['disable-model-invocation'] === 'true']));
  return skills;
}

const problem = (ruleId, line, message) => ({ ruleId, line, column: 1, message });

function lengthProblems(text) {
  const lines = text.endsWith('\n') ? text.split('\n').length - 1 : text.split('\n').length;
  return lines > MAX_SKILL_LINES
    ? [problem('md/skill-length', 1, `${lines} lines; a SKILL.md stays under ${MAX_SKILL_LINES}. Move reference only some branches need into a supporting file linked from SKILL.md.`)]
    : [];
}

function triggerProblems(text) {
  const lines = text.split('\n');
  const parsed = parseFrontmatter(lines);
  if (!parsed || parsed.fields['disable-model-invocation'] === 'true') return [];
  if (TRIGGER.test(parsed.fields.description || '')) return [];
  const line = Math.max(1, lines.findIndex(content => content.startsWith('description:')) + 1);
  return [problem('md/description-trigger', line, 'The description names no trigger. Add "Use when ..." with the situations and words a user types.')];
}

/** Loads and Extends that name a missing skill, or one only the user can start */
function referenceProblems(prose) {
  const known = knownSkills();
  return prose.flatMap(({ line, text }) => [...text.matchAll(SKILL_REF)].flatMap(([, name]) => {
    if (!known.has(name)) return [problem('md/skill-ref', line, `No skill named "${name}". Fix the name, or drop the reference.`)];
    if (known.get(name)) return [problem('md/skill-ref', line, `"${name}" is user-invoked, so nothing can load it. Tell the user to run /${name}.`)];
    return [];
  }));
}

/** Skill-mechanics problems of one agent-read file; `prose` is its lines outside code fences */
function lintSkillMechanics(relPath, text, prose) {
  const skillFile = SKILL_FILE.test(relPath) ? [...lengthProblems(text), ...triggerProblems(text)] : [];
  return [...skillFile, ...referenceProblems(prose)];
}

module.exports = { lintSkillMechanics };
