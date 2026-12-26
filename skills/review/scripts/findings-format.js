/**
 * The shape every review agent returns (review-base AGENT-BRIEF.md Agent Output Format) and the
 * comment style checks the Voice Pass must meet (review-base Comment Style), as code. The
 * prefixes and their rank come from the Finding Prefixes table in review-base SKILL.md.
 */

const fs = require('fs');
const path = require('path');

const BASE_SKILL = fs.readFileSync(path.join(__dirname, '..', '..', 'review-base', 'SKILL.md'), 'utf8');
const PREFIXES = [...BASE_SKILL.split('## Finding Prefixes')[1].split('\n## ')[0].matchAll(/^\| `(\[[^\]]+\])`/gm)].map(([, prefix]) => prefix);
const TYPES = ['inline', 'general'];
const escape = text => text.replace(/[[\]]/g, '\\$&');
const PREFIX_AT_START = new RegExp(`^\\s*(?:${PREFIXES.map(escape).join('|')})`);
const SECTION_LABEL = /^\s*(?:Why|Suggestion|Fix|Problem|Impact|Behavioral change):/m;

const isText = value => typeof value === 'string' && value.trim() !== '';

/** What is wrong with one finding, or '' when it has the Agent Output Format shape */
function findingProblem(finding) {
  if (!finding || typeof finding !== 'object' || Array.isArray(finding)) return 'a finding is not an object';
  if (!TYPES.includes(finding.type)) return `type must be "inline" or "general", not ${JSON.stringify(finding.type)}`;
  if (!PREFIXES.includes(finding.prefix)) return `prefix must be one of ${PREFIXES.join(', ')}, not ${JSON.stringify(finding.prefix)}`;
  if (!isText(finding.comment)) return 'a finding has no comment';
  if (finding.type === 'inline' && !isText(finding.file_path)) return 'an inline finding has no file_path';
  if (finding.type === 'inline' && !isText(finding.code_pattern)) return `the inline finding on ${finding.file_path} has no code_pattern from a + line`;
  return '';
}

/** The Comment Style rules a script can check on a finding after the Voice Pass */
function voiceProblems(finding) {
  const text = String(finding.comment ?? '').replace(PREFIX_AT_START, '').trim();
  const problems = [];
  if (/[^.]\.$/.test(text)) problems.push('ends with a period');
  if (SECTION_LABEL.test(text)) problems.push(`uses a section label such as Why: (${SECTION_LABEL.exec(text)[0].trim()})`);
  const file = finding.type === 'inline' && finding.file_path ? path.basename(finding.file_path) : '';
  if (file && text.includes(file)) problems.push(`names its own file ${file}: the comment already sits on it`);
  return problems;
}

const rank = finding => PREFIXES.indexOf(finding.prefix);

module.exports = { PREFIXES, PREFIX_AT_START, findingProblem, voiceProblems, rank };
