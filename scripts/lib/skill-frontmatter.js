/**
 * YAML frontmatter parsing for SKILL.md and agent markdown files.
 *
 * Shared by the skill validator and the config inventory so the parse rules
 * live in exactly one place.
 */

const fs = require('fs');

const KEBAB_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const BLOCK_SCALARS = new Set(['|', '>', '|-', '>-']);

/** A `[` list left open on the key line, or starting on the indented line below it */
function opensFlowList(value, nextLine = '') {
  if (value.startsWith('[')) return !value.endsWith(']');
  return value === '' && /^\s+\[/.test(nextLine);
}

/** The indented lines under line `start`, trimmed, up to the closing `---` or the first line `isLast` accepts */
function indentedLines(lines, start, closeIndex, isLast = () => false) {
  const pieces = [];
  for (let i = start + 1; i < closeIndex && /^\s+\S/.test(lines[i]); i += 1) {
    pieces.push(lines[i].trim());
    if (isLast(lines[i].trim())) break;
  }
  return pieces;
}

/** A field's value and the last line it takes: a plain value, a block scalar, or a wrapped flow list */
function readValue(lines, i, closeIndex, value) {
  // A block scalar owns every indented line under it; treating those as keys
  // would invent frontmatter fields that YAML never declared.
  if (BLOCK_SCALARS.has(value)) {
    const block = indentedLines(lines, i, closeIndex);
    return { value: block.join(' '), lastIndex: i + block.length };
  }
  if (!opensFlowList(value, lines[i + 1])) return { value, lastIndex: i };
  // Join a flow list wrapped across indented lines (prettier's style) into one line
  const wrapped = indentedLines(lines, i, closeIndex, piece => piece.endsWith(']'));
  const list = [value, ...wrapped].filter(Boolean).join(' ').replace(/^\[\s+/, '[').replace(/\s+\]$/, ']');
  return { value: list, lastIndex: i + wrapped.length };
}

/**
 * Parse frontmatter from an array of lines.
 * @returns {{fields: object, bodyStart: number}|null} null when absent or unterminated
 */
function parseFrontmatter(lines) {
  if (!lines.length || lines[0].trimEnd() !== '---') return null;
  const closeIndex = lines.findIndex((line, index) => index > 0 && line.trimEnd() === '---');
  if (closeIndex === -1) return null;

  const fields = {};
  for (let i = 1; i < closeIndex; i += 1) {
    const line = lines[i];
    const colonIndex = line.indexOf(':');
    if (line.startsWith('#') || colonIndex === -1) continue;
    const { value, lastIndex } = readValue(lines, i, closeIndex, line.slice(colonIndex + 1).trim());
    fields[line.slice(0, colonIndex).trim()] = value;
    i = lastIndex;
  }
  return { fields, bodyStart: closeIndex + 1 };
}

/** Read a markdown file and return its parsed frontmatter fields, or {} */
function readFrontmatterFields(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const parsed = parseFrontmatter(fs.readFileSync(filePath, 'utf8').split('\n'));
  return parsed ? parsed.fields : {};
}

/**
 * Read the `Extends: <base>` declaration from a skill body, or null.
 * Tolerates both plain (`Extends:`) and bold (`**Extends:**`) markdown forms,
 * which coexist across skills in this repo.
 */
function readExtends(filePath) {
  if (!fs.existsSync(filePath)) return null;
  const match = fs
    .readFileSync(filePath, 'utf8')
    .match(/^\*{0,2}Extends:\*{0,2}\s*`?([\w-]+)`?/m);
  return match ? match[1] : null;
}

module.exports = { parseFrontmatter, readFrontmatterFields, readExtends, KEBAB_RE };
