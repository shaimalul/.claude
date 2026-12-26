/**
 * Small readers for a report's content fragment. The fragment is the house
 * markup, written flat (sections, figures, and tables do not nest in
 * themselves), so a pattern per element reads it without a parser.
 */

/** Every `<tag ...>...</tag>` in `html`, with its opening tag and inner markup */
const elements = (html, tag) => [...html.matchAll(new RegExp(`(<${tag}\\b[^>]*>)([\\s\\S]*?)</${tag}>`, 'gi'))]
  .map(([whole, open, inner]) => ({ whole, open, inner }));

const attr = (tag, name) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
const classesOf = tag => (attr(tag, 'class') || '').split(/\s+/).filter(Boolean);
const hasClass = (tag, name) => classesOf(tag).includes(name);

/** The visible text of some markup, entities read as one character */
const textOf = html => html.replace(/<[^>]+>/g, ' ').replace(/&(?:[a-z]+|#\d+);/gi, 'x').replace(/\s+/g, ' ').trim();

const wordsOf = text => text.split(/\s+/).filter(word => /[\p{L}\p{N}]/u.test(word));
const sentencesOf = text => text.split(/(?<=[.!?])\s+/).filter(sentence => wordsOf(sentence).length);

/** The markup with every `<svg>` blanked, so rules for the page skip a figure's drawing */
const withoutSvg = html => html.replace(/<svg\b[\s\S]*?<\/svg>/gi, svg => svg.replace(/[^\n]/g, ' '));

/** Opening tags whose class list has `name` */
const tagsWithClass = (html, name) => [...html.matchAll(/<[a-z][\w-]*\b[^>]*>/gi)].map(([tag]) => tag).filter(tag => hasClass(tag, name));

const problem = (ruleId, message) => ({ ruleId, message });

/** Each `tag` element carrying `className`, read from its own opening tag to the next closing tag: for a block that holds no `tag` of its own */
const leafBlocks = (html, tag, className) => [...html.matchAll(new RegExp(`<${tag}\\b[^>]*>`, 'gi'))]
  .filter(([open]) => hasClass(open, className))
  .map(({ 0: open, index }) => {
    const from = index + open.length;
    const inner = html.slice(from, html.indexOf(`</${tag}>`, from));
    return { open, inner, whole: `${open}${inner}</${tag}>` };
  });

const VOID = /^(?:br|hr|img|input|meta|link|wbr|source|col)$/i;

/** The opening tags of an element's direct children, read from where its own opening tag ends */
function childTags(html, from) {
  const children = [];
  let depth = 0;
  for (const [tag, close, name] of html.slice(from).matchAll(/<(\/?)([a-z][\w-]*)\b[^>]*>/gi)) {
    if (close) { depth -= 1; if (depth < 0) break; continue; }
    if (depth === 0) children.push({ tag, name: name.toLowerCase() });
    if (!VOID.test(name) && !tag.endsWith('/>')) depth += 1;
  }
  return children;
}

/** The direct children of every `tag` element carrying `className` */
const childrenOf = (html, className, tag = 'div') => [...html.matchAll(new RegExp(`<${tag}\\b[^>]*>`, 'gi'))]
  .filter(([open]) => hasClass(open, className)).map(match => childTags(html, match.index + match[0].length));

module.exports = { elements, attr, classesOf, hasClass, textOf, wordsOf, sentencesOf, withoutSvg, tagsWithClass, problem, leafBlocks, childTags, childrenOf };
