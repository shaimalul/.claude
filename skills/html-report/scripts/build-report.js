#!/usr/bin/env node
/**
 * Builds one self-contained report page from a content fragment: the house styles, the fonts
 * and the page script are inlined, so the page opens offline and loads nothing.
 *
 * Usage: node build-report.js <content.html> <out.html>
 * Exit: 0 page written, 1 the fragment breaks the page contract (page-contract.js; each FAIL says the fix), 64 usage.
 */

const fs = require('fs');
const path = require('path');
const { findProblems, TITLE, STYLESHEETS } = require('./page-contract');
const { elements, attr, hasClass } = require('./html-scan');
const { canvasProblems } = require('./canvas-contract');
const { embedCanvases } = require('./canvas');

const ASSETS = path.join(__dirname, '..', 'assets');
const FONTS = [
  { family: 'Archivo', file: 'archivo.woff2', weight: '700 800', style: 'normal' },
  { family: 'Geist', file: 'geist.woff2', weight: '400 600', style: 'normal' },
  { family: 'Geist Mono', file: 'geistmono.woff2', weight: '400 500', style: 'normal' },
];
// The script fills the rail with the lead's facts and a numbered index of the sections.
const RAIL = '<aside class="rail" aria-label="On this page"></aside>';
// A page this short reads without an index, so it gets no rail and no section numbers
const RAIL_SECTIONS = 4;

const readAsset = name => fs.readFileSync(path.join(ASSETS, name), 'utf8');
const escapeHtml = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function fontFace({ family, file, weight, style }) {
  const data = fs.readFileSync(path.join(ASSETS, 'fonts', file)).toString('base64');
  return `@font-face{font-family:"${family}";font-style:${style};font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${data}) format("woff2")}`;
}

const indexed = content => elements(content, 'section').filter(({ open, inner }) => !hasClass(open, 'lead') && /<h2\b/i.test(inner)).length >= RAIL_SECTIONS;

/** A waffle is written as one empty div; the page draws it as 100 cells, its data-v of them filled */
const drawWaffles = content => content.replace(/(<div\b[^>]*>)\s*<\/div>/g, (whole, open) => {
  if (!hasClass(open, 'waffle')) return whole;
  const on = Number(attr(open, 'data-v'));
  return `${open}${'<i class="on"></i>'.repeat(on)}${'<i></i>'.repeat(100 - on)}</div>`;
});

function buildPage(content, dir) {
  const [, title] = TITLE.exec(content);
  const monoFont = fontFace(FONTS.find(f => f.family === 'Geist Mono'));
  const body = embedCanvases(drawWaffles(content.trim()), dir, monoFont);
  const styles = [...FONTS.map(fontFace), ...STYLESHEETS.map(readAsset)].join('\n');
  return [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(title)}</title>`,
    `<style>\n${styles}\n</style>`,
    '</head>',
    '<body>',
    indexed(content) ? body.replace('<main>', `${RAIL}\n<main>`) : body,
    `<script>\n${readAsset('report.js')}\n</script>`,
    '</body>',
    '</html>',
    '',
  ].join('\n');
}

function main([contentFile, outFile]) {
  if (!contentFile || !outFile) {
    console.error('Usage: build-report.js <content.html> <out.html>');
    process.exit(64);
  }
  if (!fs.existsSync(contentFile)) {
    console.error(`FAIL no content file at ${contentFile}`);
    process.exit(1);
  }
  const content = fs.readFileSync(contentFile, 'utf8');
  const dir = path.dirname(path.resolve(contentFile));
  const problems = [...findProblems(content), ...canvasProblems(content, dir)];
  if (problems.length) {
    problems.forEach(({ ruleId, message }) => console.error(`FAIL ${ruleId} ${message}`));
    process.exit(1);
  }
  fs.writeFileSync(outFile, buildPage(content, dir));
  console.log(`Report written: ${outFile} (${Math.round(fs.statSync(outFile).size / 1024)} KB)`);
}

if (require.main === module) main(process.argv.slice(2));

module.exports = { FONTS, fontFace };
