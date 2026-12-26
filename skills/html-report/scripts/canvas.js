/**
 * The canvas figure: assembles the vendored architecture-canvas viewer around a scene, puts it in the
 * house look (Geist Mono, the house ground and accent, no font loaded from outside), and embeds it in
 * the report page as a sandboxed iframe.
 */

const fs = require('fs');
const path = require('path');
const { leafBlocks, attr } = require('./html-scan');

const VENDOR = path.join(__dirname, '..', 'vendor', 'architecture-canvas');
const TEMPLATE = path.join(VENDOR, 'assets', 'template.html');

// The upstream look swapped for the house one: [what upstream writes, what the page gets]
const HOUSE = [
  [/<link\b[^>]*fonts\.(?:googleapis|gstatic)\.com[^>]*>\n?/g, ''],
  [/JetBrains Mono/g, 'Geist Mono'],
  [/#0E1217/g, '#15181d'],
  [/(:root, html\[data-theme="dark"\] \{[^}]*--accent: )#7DD3FC/, '$1#e3a857'],
];

// Fixes for living in a sandboxed iframe: the frame has no address to write the view into, and it may
// be measured before the report lays it out, so the first fit repeats once the frame gets its real size
const EMBED = [
  ["history.replaceState(null, '', h);", "try { history.replaceState(null, '', h); } catch (e) { /* sandboxed frame: no address to keep the view in */ }"],
  ['if (!readHash()) fit(false);', "if (!readHash()) { fit(false); window.addEventListener('resize', () => fit(false), { once: true }); }"],
];

const escapeHtml = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const escapeAttr = text => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const slugOf = title => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** The viewer page for one scene, as upstream build.js assembles it, then in the house look */
function canvasPage(scene, title, fontCss) {
  const page = fs.readFileSync(TEMPLATE, 'utf8')
    .replace('{{TITLE}}', escapeHtml(title))
    .replace('{{KICKER}}', escapeHtml(title.toUpperCase()))
    .replace('{{SUB_HTML}}', '')
    .replace('{{SLUG}}', slugOf(title))
    .replace('{{SCENE}}', () => scene);
  return [...HOUSE, ...EMBED].reduce((html, [from, to]) => html.replace(from, to), page).replace('</head>', `<style>\n${fontCss}\n</style>\n</head>`);
}

/** Each canvas figure gets its viewer and a full-screen button ahead of its caption */
function embedCanvases(content, dir, fontCss) {
  return leafBlocks(content, 'figure', 'canvas').reduce((html, { open, inner, whole }) => {
    const title = attr(open, 'data-title');
    const scene = fs.readFileSync(path.join(dir, attr(open, 'data-scene')), 'utf8');
    const frame = `<iframe class="canvas-view" sandbox="allow-scripts" title="${escapeAttr(title)}" srcdoc="${escapeAttr(canvasPage(scene, title, fontCss))}"></iframe>`;
    const bar = '<div class="canvas-bar"><button type="button" class="copy" data-act="fullscreen">Full screen</button></div>';
    return html.replace(whole, `${open}${bar}${frame}${inner}</figure>`);
  }, content);
}

module.exports = { embedCanvases, VENDOR };
