/**
 * Markdown rules for the files agents read in this config repo (agents,
 * skills, rules, CLAUDE.md, README). Each problem names the line and the fix.
 */

const { lintSkillMechanics } = require('./md-skill-rules');

const FENCE = /^ {0,3}(`{3,}|~{3,})(.*)$/;

/** Lines outside code fences, with their 1-based numbers; fence openers are reported separately */
function scan(text) {
  const prose = [];
  const openers = [];
  let open = null;
  text.split('\n').forEach((line, index) => {
    const fence = FENCE.exec(line);
    if (fence && !open) {
      open = { char: fence[1][0], length: fence[1].length };
      openers.push({ line: index + 1, info: fence[2].trim() });
    } else if (fence && fence[1][0] === open.char && fence[1].length >= open.length && !fence[2].trim()) {
      open = null;
    } else if (!open) {
      prose.push({ line: index + 1, text: line });
    }
  });
  return { prose, openers, open: Boolean(open) };
}

/** The line where a fence opens and never closes, or 0 */
function unclosedFenceLine(text) {
  const { openers, open } = scan(text);
  return open ? openers.at(-1).line : 0;
}

/** Frontmatter lines are YAML, not prose */
function skipFrontmatter(prose) {
  if (prose[0]?.text !== '---') return prose;
  const end = prose.findIndex((entry, index) => index > 0 && entry.text === '---');
  return end === -1 ? prose : prose.slice(end + 1);
}

const withoutCode = line => line.replace(/`[^`]*`/g, '');

/** Deepest heading a file kind allows: skills and agents h3, instruction files h2 */
function maxDepth(relPath) {
  if (/^(?:rules\/|CLAUDE\.md$)/.test(relPath)) return 2;
  return 3;
}

const problem = (ruleId, line, message) => ({ ruleId, line, column: 1, message });

/** Every Markdown problem in `text`, for the file at `relPath` (relative to the config repo) */
function lintMarkdown(relPath, text) {
  const { prose: all, openers } = scan(text);
  const prose = skipFrontmatter(all);
  const problems = openers
    .filter(opener => !opener.info)
    .map(opener => problem('md/fence-language', opener.line, 'Code fence has no language. Add one: ```bash, ```typescript, ```text, ```markdown.'));

  const depth = maxDepth(relPath);
  let h1s = 0;
  prose.forEach(({ line, text: content }, index) => {
    const previous = prose[index - 1];
    const underlinesText = previous?.line === line - 1 && previous.text.trim() && !/^\s*(?:[-*+|#>]|\d+\.)/.test(previous.text);
    if (/^(?:=+|-+)\s*$/.test(content) && underlinesText) {
      problems.push(problem('md/atx-heading', line, 'This underline turns the line above into a heading. Write the heading with # notation.'));
    }
    const heading = /^(#{1,6}) /.exec(content);
    if (heading?.[1].length === 1) h1s += 1;
    if (heading && heading[1].length > depth) {
      problems.push(problem('md/heading-depth', line, `h${heading[1].length} is too deep: this file allows up to h${depth}. Flatten the section.`));
    }
    if (/^\s*(?:\*|•) /.test(content) || /^\s*•/.test(content)) {
      problems.push(problem('md/bullet', line, 'List items use "-", never "*" or "•".'));
    }
    if (/\*\*[^*\s][^*]*\*\*/.test(withoutCode(content))) {
      problems.push(problem('md/no-bold', line, 'No bold in prose. Use CAPS, a heading, or plain text.'));
    }
  });
  if (h1s !== 1) problems.push(problem('md/single-h1', 1, `Found ${h1s} h1 headings; a file has exactly one.`));
  return [...problems, ...lintSkillMechanics(relPath, text, prose)];
}

module.exports = { lintMarkdown, unclosedFenceLine };
