/**
 * The page contract for a report's blocks: tables, numbers drawn as a chart,
 * status cells, diffs, bars, and the one amber highlight a section may carry.
 */

const { elements, attr, hasClass, textOf, tagsWithClass, withoutSvg, problem, leafBlocks, childTags, childrenOf } = require('./html-scan');

const SCROLL = /<div\b[^>]*\bclass="scroll"[^>]*>\s*<(table|pre)\b[\s\S]*?<\/\1>\s*<\/div>/gi;
const STATUS = /<(td|span|p)\b[^>]*\bclass="(?:yes|warn|open)"[^>]*>([\s\S]*?)<\/\1>/gi;

function tableProblems(content) {
  const tables = (content.match(/<(?:table|pre)\b/gi) ?? []).length;
  const wrapped = [...content.matchAll(SCROLL)].map(([block]) => block);
  const reachable = wrapped.filter(block => {
    const open = block.slice(0, block.indexOf('>') + 1);
    return attr(open, 'role') === 'region' && attr(open, 'aria-label')?.trim() && attr(open, 'tabindex') === '0';
  });
  const problems = reachable.length < tables
    ? [problem('hr/scroll', 'wrap each table and code block in <div class="scroll" role="region" aria-label="..." tabindex="0"> so a keyboard can scroll it')]
    : [];
  if ([...withoutSvg(content).matchAll(STATUS)].some(([, , cell]) => !textOf(cell))) {
    problems.push(problem('hr/status-word', 'a status cell or tag holds its word (Holds, Not checked, Partial): colour is only the second signal'));
  }
  return problems;
}

function diffProblems(content) {
  const diffs = elements(content, 'table').filter(({ open }) => hasClass(open, 'diff')).map(({ inner }) => inner).join('\n');
  const minus = /<td\b[^>]*\bclass="s"[^>]*>-<\/td>/.test(diffs);
  const unnamed = [...diffs.matchAll(/<tr\b[^>]*>/gi)].some(([tag]) => hasClass(tag, 'add') && !/^L\d+$/.test(attr(tag, 'id') || ''));
  return minus || unnamed ? [problem('hr/diff', 'in a diff, write the minus sign as &minus; and give each added row id="L<line>"')] : [];
}

function barProblems(content) {
  return elements(content, 'ul').filter(({ open }) => hasClass(open, 'bars')).flatMap(({ inner }) => {
    const rows = elements(inner, 'li');
    const values = tagsWithClass(inner, 'bf').map(tag => Number(/--v:\s*([\d.]+)/.exec(attr(tag, 'style') || '')?.[1]));
    const unprinted = rows.some(({ inner: row }) => !textOf(elements(row, 'span').find(({ open }) => hasClass(open, 'bv'))?.inner || ''));
    const keys = rows.filter(({ open }) => hasClass(open, 'key')).length;
    return values.some(value => !(value >= 0 && value <= 100)) || unprinted || keys > 1
      ? [problem('hr/bars', 'each bar sets --v from 0 to 100 (a percent of the largest), prints its number in .bv, and one row at most is key')]
      : [];
  });
}

const UNIT = /^(?:to|k|m|b|bn|ms|s|sec|min|h|d|kb|mb|gb|x|pp|pts?)$/i;
const NUMBER = /^\d+(?:\.\d+)?(?:k|m|b|bn|ms|s|min|h|d|kb|mb|gb|x|pp)?$/i;
const DATE = /\b\d{4}-\d{2}-\d{2}\b/;

/** A cell is a number when, without signs, %, commas, parentheses, 'to', and units, only numbers are left; a date is not */
function isNumberCell(cell) {
  const text = textOf(cell.replace(/&(?:minus|ndash|mdash|plusmn|times|nbsp|thinsp|#8722);/gi, ' '));
  const tokens = text.replace(/[%+\-−–,()±$€£~≈]/g, ' ').split(/\s+/).filter(token => token && !UNIT.test(token));
  return !DATE.test(text) && tokens.length > 0 && tokens.every(token => NUMBER.test(token));
}

/** A table of three or more rows whose cells after the first column are at least two thirds numbers */
function isNumberTable(table) {
  const rows = elements(elements(table, 'tbody')[0]?.inner || table, 'tr')
    .map(({ inner }) => elements(inner, 'td').map(({ inner: cell }) => cell)).filter(cells => cells.length);
  const values = rows.flatMap(cells => cells.slice(1));
  return rows.length >= 3 && rows[0].length >= 2 && values.filter(isNumberCell).length * 3 >= values.length * 2;
}

/** Numbers to compare are a chart; the exact table goes in a <details> under it */
function chartProblems(content) {
  return elements(content, 'section').flatMap(({ inner }) => {
    if (/<svg\b/i.test(inner) || ['bars', 'waffle', 'stack'].some(chart => tagsWithClass(inner, chart).length)) return [];
    const outside = inner.replace(/<details\b[\s\S]*?<\/details>/gi, '');
    return elements(outside, 'table').filter(({ open, whole }) => hasClass(open, 'tbl') && isNumberTable(whole))
      .map(() => problem('hr/chart', 'a table of numbers to compare: draw them as a chart (SHAPES.md bars, or a drawn chart by FIGURES.md), and put the exact table under it in a <details>'));
  });
}

// The blocks amber can mark; all the key rows of one block (the Blocker rows of a findings list) are one highlight.
// A div is read only when it is a stack: the scan does not track nesting, and a stack holds spans alone.
const AMBER_BLOCKS = [['ol', ['key']], ['ul', ['key']], ['dl', ['key']], ['table', ['warn', 'pick']], ['figure', ['hot', 'now']], ['div', ['key'], 'stack']];

/** Amber marks one block per section: a key row, the hot path, a current station, a warn status, or a picked column */
function amberProblems(content) {
  return elements(content, 'section').flatMap(({ inner }) => {
    const marks = AMBER_BLOCKS.flatMap(([tag, names, only]) => (only ? leafBlocks(inner, tag, only) : elements(inner, tag))
      .filter(({ whole }) => names.some(name => tagsWithClass(whole, name).length))).length;
    return marks > 1 ? [problem('hr/amber', `${marks} blocks in one section carry amber: keep one highlight, or split the section`)] : [];
  });
}

/** Each side of a split is a <div> panel: a figure placed straight in it loses its own panel to `.split .scene` */
function splitProblems(content) {
  return childrenOf(withoutSvg(content), 'split').filter(children => children.some(({ name }) => name !== 'div'))
    .map(() => problem('hr/split', 'each side of a split is a <div> panel: wrap the figure or block in <div>…</div>'));
}

/** Text straight in a section's column has no house spacing or measure: it sits flush under the block before it */
function looseTextProblems(content) {
  const html = withoutSvg(content);
  return [...html.matchAll(/<section\b[^>]*>\s*(<div\b[^>]*>)/gi)].filter(match => hasClass(match[1], 'w'))
    .map(match => childTags(html, match.index + match[0].length))
    .filter(children => children.some(({ tag, name }) => name === 'h3' || (name === 'p' && !attr(tag, 'class'))))
    .map(() => problem('hr/loose-text', 'a <p> or <h3> straight in a section has no spacing: make the p a p.intro or p.aside, or put the h3 and its text in a div.box'));
}

const blockProblems = content => [
  ...tableProblems(content), ...chartProblems(content), ...splitProblems(content), ...looseTextProblems(content), ...diffProblems(content), ...barProblems(content), ...amberProblems(content),
];

module.exports = { blockProblems };
