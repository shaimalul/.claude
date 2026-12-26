/**
 * CONTEXT.md shape from CONTEXT-FORMAT.md: one h1, each term defined in one or two
 * sentences, and no implementation detail (code fences, file paths, function calls).
 */

const MAX_SENTENCES = 2;
const BOLD_TERM = /^\*\*(.+?)\*\*:\s*(.*)$/;
const HEADING_TERM = /^###\s+(.+?)\s*$/;
const FENCE = /^\s*(?:```|~~~)/;
const CODE_SPAN = /`([^`]+)`/g;
const PATH_OR_CALL = /[\w.-]\/[\w*.-]|\.(?:[cm]?[jt]sx?|py|json|ya?ml|md|sql|sh|go|java)$|\w\(/;
const ABBREVIATIONS = /\b(?:e\.g|i\.e|etc|vs)\./gi;

const sentences = text => text.replace(ABBREVIATIONS, 'x').split(/[.!?](?=\s|$)/).filter(part => /\w/.test(part)).length;

/** Lines outside code fences, each `{ text, line }`, and the line of each fence opener */
function splitFences(lines) {
  let open = false;
  const prose = [];
  const fences = [];
  lines.forEach((text, index) => {
    if (FENCE.test(text)) {
      if (!open) fences.push(index + 1);
      open = !open;
    } else if (!open) prose.push({ text, line: index + 1 });
  });
  return { prose, fences };
}

/** Each term `{ name, line, definition }`: a bold term's definition is its paragraph, a heading term's runs to the next heading */
function terms(prose) {
  const found = [];
  let current = null;
  for (const { text, line } of prose) {
    const match = BOLD_TERM.exec(text) || HEADING_TERM.exec(text);
    if (match) {
      const isHeading = text.startsWith('#');
      current = { name: match[1], line, definition: isHeading ? [] : [match[2]], untilHeading: isHeading };
      found.push(current);
    } else if (!current || /^#/.test(text) || (!current.untilHeading && text.trim() === '')) {
      current = null;
    } else if (!/^_Avoid_/.test(text)) current.definition.push(text);
  }
  return found;
}

function implementationProblems(prose, fences) {
  const fenced = fences.map(line => ({ id: 'dm/context-implementation', line, message: 'A code block is implementation detail. CONTEXT.md is a glossary: move code to the docs or the source.' }));
  const spans = prose.filter(({ text }) => [...text.matchAll(CODE_SPAN)].some(([, code]) => PATH_OR_CALL.test(code)))
    .map(({ line }) => ({ id: 'dm/context-implementation', line, message: 'A file path or function call is implementation detail. Define what the term IS, in domain words.' }));
  return [...fenced, ...spans];
}

function definitionProblems(prose) {
  return terms(prose).flatMap(term => {
    const count = sentences(term.definition.join(' '));
    return count > MAX_SENTENCES ? [{ id: 'dm/context-definition', line: term.line, message: `"${term.name}" takes ${count} sentences. Define what it IS in one or two.` }] : [];
  });
}

/** Problems of one CONTEXT.md text, each `{ id, line, message }` */
function contextProblems(text) {
  const { prose, fences } = splitFences(text.split('\n'));
  const titles = prose.filter(({ text: line }) => /^# \S/.test(line)).length;
  const h1 = titles === 1 ? [] : [{ id: 'dm/context-h1', line: 1, message: `Found ${titles} h1 titles; a CONTEXT.md has one: "# <Context Name>".` }];
  return [...h1, ...definitionProblems(prose), ...implementationProblems(prose, fences)].sort((a, b) => a.line - b.line);
}

module.exports = { contextProblems };
