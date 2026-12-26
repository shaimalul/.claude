/**
 * The page contract for the block bank: the matrix, checklist, timeline, quote, columns,
 * small multiples, waffle, stack, and sparkline, and the rhythm of blocks down the page.
 */

const { elements, attr, hasClass, textOf, tagsWithClass, withoutSvg, problem, leafBlocks, childrenOf } = require('./html-scan');

const STATUS_FIRST = /^\s*<span\b[^>]*\bclass="(?:yes|warn|open)"/;

function matrixProblems(content) {
  const rows = leafBlocks(content, 'table', 'matrix').flatMap(({ inner }) => elements(elements(inner, 'tbody')[0]?.inner || '', 'tr'));
  return rows.some(({ inner }) => !/^\s*<th\b[^>]*\bscope="row"/.test(inner))
    ? [problem('hr/matrix', 'a matrix opens each body row with <th scope="row">, the criterion; the options are the columns')]
    : [];
}

function rowProblems(content) {
  const checks = leafBlocks(content, 'ul', 'checks').flatMap(({ inner }) => elements(inner, 'li'));
  const events = leafBlocks(content, 'ol', 'tl').flatMap(({ inner }) => elements(inner, 'li'));
  const quotes = leafBlocks(content, 'blockquote', 'quote');
  return [
    ...(checks.some(({ inner }) => !STATUS_FIRST.test(inner)) ? [problem('hr/checks', 'each check opens with its status word: <li><span class="yes">Holds</span><div>…</div></li>')] : []),
    ...(events.some(({ inner }) => !/^\s*<span\b[^>]*\bclass="when"[^>]*>[^<\s][^<]*<\/span>/.test(inner))
      ? [problem('hr/tl', 'each timeline event opens with its time or step: <li><span class="when">09:12</span><div>…</div></li>')] : []),
    ...(quotes.some(({ inner }) => !textOf(elements(inner, 'p').find(({ open }) => hasClass(open, 'by'))?.inner || ''))
      ? [problem('hr/quote', 'a quote ends with <p class="by">, who said it and where')] : []),
  ];
}

function colsProblems(content) {
  return childrenOf(withoutSvg(content), 'cols').filter(children => children.length < 3 || children.length > 4 || children.some(({ name }) => name !== 'div'))
    .map(() => problem('hr/cols', 'columns are three or four <div> panels; two sides are a split, more than four is a table'));
}

/** The cases of each section: one chunk per case, from its opening tag to the end of its drawing */
const casesOf = inner => inner.split(/<div\b[^>]*\bclass="case"[^>]*>/).slice(1).map(chunk => chunk.slice(0, chunk.indexOf('</svg>') + 6));

function casesProblems(content) {
  return elements(content, 'section').filter(({ inner }) => tagsWithClass(inner, 'cases').length).flatMap(({ inner }) => {
    const cases = casesOf(inner);
    const boxes = new Set(cases.map(chunk => attr(/<svg\b[^>]*>/i.exec(chunk)?.[0] || '', 'viewBox')));
    const labelled = cases.every(chunk => {
      const svg = /<svg\b[^>]*>/i.exec(chunk)?.[0] || '';
      return /^\s*<p\b[^>]*\bclass="(?:yes|warn|open)"[^>]*>[^<\s]/.test(chunk) && hasClass(svg, 'mini') && attr(svg, 'role') === 'img' && attr(svg, 'aria-label')?.trim();
    });
    return cases.length < 2 || cases.length > 6 || boxes.size !== 1 || !labelled
      ? [problem('hr/cases', 'small multiples are two to six cases, each a status word, an h3, and an <svg class="mini" role="img" aria-label> on one shared viewBox')]
      : [];
  });
}

const named = tag => attr(tag, 'role') === 'img' && attr(tag, 'aria-label')?.trim();

function chartProblems(content) {
  const waffles = tagsWithClass(content, 'waffle').filter(tag => !named(tag) || !/^(?:\d|[1-9]\d|100)$/.test(attr(tag, 'data-v') || ''));
  const stacks = leafBlocks(content, 'div', 'stack').filter(({ open, inner }) => {
    const parts = elements(inner, 'span').filter(({ open: seg }) => hasClass(seg, 'seg'));
    const total = parts.reduce((sum, { open: seg }) => sum + Number(/--v:\s*([\d.]+)/.exec(attr(seg, 'style') || '')?.[1] ?? NaN), 0);
    return !named(open) || !(Math.abs(total - 100) <= 0.5) || parts.some(({ inner: label }) => !textOf(label));
  });
  const sparks = tagsWithClass(content, 'spark').filter(tag => /^<svg\b/i.test(tag) && !named(tag));
  return [
    ...(waffles.length ? [problem('hr/waffle', 'a waffle is <div class="waffle" role="img" aria-label="94 of 100 reads hit" data-v="94">, data-v a whole number from 0 to 100')] : []),
    ...(stacks.length ? [problem('hr/stack', 'a stack has role="img" and an aria-label, and its <span class="seg" style="--v:N"> parts add to 100, each naming itself')] : []),
    ...(sparks.length ? [problem('hr/spark', 'a sparkline is <svg class="spark" role="img" aria-label="the values">, so a screen reader hears them')] : []),
  ];
}

// The blocks a reader sees as the shape of a section
const KINDS = ['fl', 'tbl', 'diff', 'bars', 'split', 'cols', 'box', 'list', 'cmd', 'kv', 'terms', 'checks', 'tl', 'quote', 'code', 'tree', 'cases', 'waffle', 'stack', 'scene', 'canvas'];

/** Three sections in a row with the same blocks read as one template repeated */
function rhythmProblems(content) {
  const shapes = elements(content, 'section').filter(({ open }) => !hasClass(open, 'lead'))
    .map(({ inner }) => KINDS.filter(kind => tagsWithClass(withoutSvg(inner), kind).length).join(' '));
  return shapes.some((shape, index) => shape && index > 1 && shape === shapes[index - 1] && shape === shapes[index - 2])
    ? [problem('hr/rhythm', 'three sections in a row use the same blocks: give one a shape that fits its content (SHAPES.md Pick The Block), or merge them')]
    : [];
}

const bankProblems = content => [
  ...matrixProblems(content), ...rowProblems(content), ...colsProblems(content), ...casesProblems(content), ...chartProblems(content), ...rhythmProblems(content),
];

module.exports = { bankProblems };
