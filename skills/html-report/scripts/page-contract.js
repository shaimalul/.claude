/**
 * The page contract of a report's content fragment: what build-report.js refuses.
 * Page-level rules live here; blocks and figures have their own files.
 */

const fs = require('fs');
const path = require('path');
const { elements, attr, classesOf, hasClass, textOf, wordsOf, sentencesOf, withoutSvg, tagsWithClass, problem } = require('./html-scan');
const { blockProblems } = require('./block-contract');
const { figureProblems } = require('./figure-contract');
const { bankProblems } = require('./bank-contract');

const ASSETS = path.join(__dirname, '..', 'assets');
const TITLE = /<!--\s*title:\s*(.+?)\s*-->/;
const OUTSIDE_FILE = /<(?:img|script|link|iframe|video|audio|source)\b[^>]*?\b(?:src|href)=["'](https?:\/\/[^"']+)["']/gi;
const OUTSIDE_CSS = /url\(\s*["']?(https?:\/\/[^"')\s]+)/gi;

// The house stylesheets, in the order the page inlines them
const STYLESHEETS = ['figure.css', 'report.css', 'bank.css'];
// The classes the house look styles: every class selector in its stylesheets
const HOUSE_CLASSES = new Set(STYLESHEETS
  .flatMap(file => [...fs.readFileSync(path.join(ASSETS, file), 'utf8').matchAll(/\.([a-zA-Z][\w-]*)/g)].map(([, name]) => name)));

function frameProblems(content) {
  const problems = [];
  if (!TITLE.test(content)) problems.push(problem('hr/title', 'no title: start the fragment with <!--title: Kind: subject -->'));
  const headlines = (content.match(/<h1\b/gi) ?? []).length;
  if (headlines !== 1) problems.push(problem('hr/h1', `${headlines} h1 elements: a page has exactly one h1, the headline that states the answer`));
  if (/<(?:style|script|html|head|body)\b/i.test(content)) problems.push(problem('hr/fragment-only', 'the fragment holds content only: drop <style>, <script>, <html>, <head>, and <body>; the build adds them'));
  const outside = [...content.matchAll(OUTSIDE_FILE), ...content.matchAll(OUTSIDE_CSS)].map(([, url]) => url);
  return [...problems, ...outside.map(url => problem('hr/outside', `loads ${url}: a page loads nothing from outside, so inline it or link to it with <a>`))];
}

function leadProblems(content) {
  const problems = [];
  const headline = sentencesOf(textOf(elements(content, 'h1')[0]?.inner || ''));
  if (headline.length > 2 || headline.some(sentence => wordsOf(sentence).length > 7)) {
    problems.push(problem('hr/headline', 'the headline is the answer in two short sentences, seven words or fewer each'));
  }
  const lede = elements(content, 'p').find(({ open }) => hasClass(open, 'lede'));
  if (lede && sentencesOf(textOf(lede.inner)).length > 3) problems.push(problem('hr/lede', 'the lede takes three sentences at most: what follows from the answer, and what to do next'));
  const facts = elements(content, 'dl').find(({ open }) => hasClass(open, 'facts'));
  const rows = facts ? (facts.inner.match(/<dt\b/gi) ?? []).length : 4;
  const keys = facts ? tagsWithClass(facts.inner, 'key').length : 0;
  if (rows < 4 || rows > 5 || keys > 1) problems.push(problem('hr/facts', `the facts hold four or five rows with one key row at most (found ${rows} rows, ${keys} keys)`));
  return problems;
}

function sectionProblems(content) {
  const sections = elements(content, 'section').filter(({ open }) => !hasClass(open, 'lead'));
  return sections.flatMap(({ inner }) => {
    const headings = elements(inner, 'h2');
    if (headings.length !== 1) return [problem('hr/section-h2', `a section has ${headings.length} h2: give it exactly one, so the rail can index it`)];
    const words = wordsOf(textOf(headings[0].inner));
    return words.length > 2 ? [] : [problem('hr/takeaway', `"${textOf(headings[0].inner)}" is a topic word: state the section's takeaway ("Two of four paths end on system Chrome")`)];
  });
}

function lookProblems(content) {
  const page = withoutSvg(content);
  const unknown = [...new Set([...page.matchAll(/<[a-z][\w-]*\b[^>]*>/gi)].flatMap(([tag]) => classesOf(tag)))].filter(name => !HOUSE_CLASSES.has(name));
  const styled = [...page.matchAll(/<[a-z][\w-]*\b[^>]*\sstyle="[^"]*"[^>]*>/gi)].map(([tag]) => tag)
    .filter(tag => !((hasClass(tag, 'bf') || hasClass(tag, 'seg')) && /^--v:\s*[\d.]+;?$/.test(attr(tag, 'style'))));
  return [
    ...unknown.map(name => problem('hr/class', `class "${name}" is not in the house look, so it renders unstyled: use a block from SHAPES.md or FIGURES.md`)),
    ...(styled.length || /<(?:animate|animateTransform|animateMotion)\b/i.test(content)
      ? [problem('hr/motion', 'the template owns all styling and motion: drop inline styles (only --v on a bar or a stack part) and SVG animation')]
      : []),
  ];
}

/** Every contract problem of a fragment, as { ruleId, message } */
function findProblems(content) {
  return [...frameProblems(content), ...leadProblems(content), ...sectionProblems(content), ...lookProblems(content), ...blockProblems(content), ...bankProblems(content), ...figureProblems(content)];
}

module.exports = { findProblems, TITLE, STYLESHEETS };
