/**
 * The page contract for a report's figures: an accessible svg with a caption, a static
 * drawing, edges before the nodes, the size budget, node names that fit their boxes,
 * a note for each numbered callout, and linked words that point at a part of a drawing.
 */

const { elements, attr, hasClass, textOf, tagsWithClass, problem } = require('./html-scan');

const MAX_PARTS = 12;
const NAME_CHAR = 7; // 13px Geist semibold, units per character
const SUB_CHAR = 6.3; // 10.5px Geist Mono

function frameProblems(figure) {
  const svg = /<svg\b[^>]*>/i.exec(figure)?.[0] || '';
  const caption = textOf(elements(figure, 'figcaption')[0]?.inner || '');
  return attr(svg, 'role') === 'img' && attr(svg, 'aria-label')?.trim() && caption
    ? []
    : [problem('hr/figure', 'a figure needs <svg role="img" aria-label="what it shows"> and a <figcaption> that states its claim and names its source')];
}

/** A figure shows its whole drawing at once; nothing steps or moves */
function staticProblems(figure) {
  const moving = /\sdata-(?:step|settle)\b/.test(figure) || tagsWithClass(figure, 'draw').length || tagsWithClass(figure, 'steps').length;
  return moving
    ? [problem('hr/figure-static', 'a figure is static: drop data-step, data-settle, the draw class, and <ol class="steps">; say each step as a numbered callout and its note')]
    : [];
}

function calloutProblems(figure) {
  const callouts = tagsWithClass(figure, 'co').length;
  const notes = elements(figure, 'ol').filter(({ open }) => hasClass(open, 'notes')).flatMap(({ inner }) => elements(inner, 'li')).length;
  return callouts === notes ? [] : [problem('hr/callouts', `${callouts} numbered callouts and ${notes} notes: give each <g class="co"> its <li> in <ol class="notes"> under the drawing`)];
}

function edgeProblems(figure) {
  const parts = [...figure.matchAll(/<(?:path|g)\b[^>]*>/gi)].map(([tag]) => tag);
  const firstNode = parts.findIndex(tag => hasClass(tag, 'node'));
  const edges = parts.map((tag, index) => ({ tag, index })).filter(({ tag }) => hasClass(tag, 'edge'));
  const late = firstNode !== -1 && edges.some(({ index }) => index > firstNode);
  const problems = late ? [problem('hr/figure-edge', 'write every edge before the first node, so nodes sit on top')] : [];
  const nodes = parts.filter(tag => hasClass(tag, 'node')).length;
  if (nodes > MAX_PARTS || edges.length > MAX_PARTS) {
    problems.push(problem('hr/figure-budget', `${nodes} nodes and ${edges.length} edges: a figure keeps ${MAX_PARTS} of each at most, so draw an overview and put the detail in a table, or draw the whole map as a canvas (FIGURES.md Canvas)`));
  }
  return problems;
}

const overflows = (text, char, right) => !attr(text.open, 'text-anchor') && Number(attr(text.open, 'x')) + textOf(text.inner).length * char > right - 8;

function labelProblems(figure) {
  return elements(figure, 'g').filter(({ open }) => hasClass(open, 'node')).flatMap(({ inner }) => {
    const rect = /<rect\b[^>]*>/i.exec(inner)?.[0] || '';
    const right = Number(attr(rect, 'x')) + Number(attr(rect, 'width'));
    const texts = elements(inner, 'text');
    const tooLong = texts.some(text => overflows(text, hasClass(text.open, 'sub') ? SUB_CHAR : NAME_CHAR, right));
    return tooLong ? [problem('hr/figure-label', `"${textOf(texts[0]?.inner || '')}" runs past its box: shorten the name or widen the box`)] : [];
  });
}

/** A linked word is reachable by keyboard and names a data-ref some drawing carries */
function refProblems(content) {
  const drawn = new Set([...content.matchAll(/<svg\b[\s\S]*?<\/svg>/gi)]
    .flatMap(([svg]) => [...svg.matchAll(/\sdata-ref="([^"]*)"/g)].flatMap(([, refs]) => refs.split(/\s+/))));
  const words = tagsWithClass(content, 'ref');
  return words.some(tag => attr(tag, 'tabindex') !== '0' || !(attr(tag, 'data-ref') || '').split(/\s+/).every(ref => ref && drawn.has(ref)))
    ? [problem('hr/ref', 'a linked word is <span class="ref" data-ref="x" tabindex="0">, and a part of a drawing carries the same data-ref')]
    : [];
}

/** Every contract problem of the house figures in a fragment */
function figureProblems(content) {
  return [...elements(content, 'figure').filter(({ open }) => hasClass(open, 'scene'))
    .flatMap(({ whole }) => [...frameProblems(whole), ...staticProblems(whole), ...edgeProblems(whole), ...labelProblems(whole), ...calloutProblems(whole)]),
  ...refProblems(content)];
}

module.exports = { figureProblems };
