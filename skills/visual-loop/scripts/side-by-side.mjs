#!/usr/bin/env node
// Writes one HTML page that pairs each reference with its render: reference
// left, render right, one row per shot, every cell fitted into the same box
// (letterboxed, never stretched). Open the page in a browser and screenshot it
// to get the comparison image critics see; no ffmpeg needed.
//
// Usage: node side-by-side.mjs --out compare.html ref1.png render1.png [ref2.png render2.png ...]
// Options: --height <px> per cell (default 540), --aspect <w:h> per cell (default 16:9)

import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, relative, resolve } from 'node:path';

const USAGE = 'usage: node side-by-side.mjs --out compare.html ref1.png render1.png [ref2.png render2.png ...] [--height 540] [--aspect 16:9]';
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function fail(message) {
  console.error(`side-by-side: ${message}\n${USAGE}`);
  process.exit(1);
}

const escape = text => text.replace(/[&<>"']/g, char => ESCAPES[char]);

function parseArgs(args) {
  const options = { out: null, height: 540, aspect: '16:9', inputs: [] };
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--out') options.out = args[++index];
    else if (arg === '--height') options.height = Number(args[++index]);
    else if (arg === '--aspect') options.aspect = args[++index];
    else options.inputs.push(arg);
  }
  return options;
}

function validate({ out, height, aspect, inputs }) {
  if (!out) fail('missing --out');
  if (!Number.isInteger(height) || height < 64) fail('--height must be an integer of at least 64');
  const ratio = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(aspect ?? '');
  if (!ratio) fail('--aspect must look like 16:9');
  if (inputs.length < 2 || inputs.length % 2 !== 0) fail('give images in pairs: reference first, then render');
  const missing = inputs.find(input => !existsSync(input) || !statSync(input).isFile());
  if (missing) fail(`not a file: ${missing}`);
  return { width: ratio[1], height: ratio[2] };
}

const cell = (src, label) =>
  `<figure><img src="${escape(src)}" alt="${escape(label)}"><figcaption>${escape(label)}</figcaption></figure>`;

function page(rows, { height }, ratio) {
  const style = [
    'body { margin: 0; padding: 16px; background: #1b1b1b; color: #e6e6e6; font: 14px/1.4 system-ui, sans-serif; }',
    '.pair { display: flex; gap: 16px; margin-bottom: 16px; }',
    'figure { margin: 0; }',
    `img { display: block; height: ${height}px; aspect-ratio: ${ratio.width} / ${ratio.height}; object-fit: contain; background: #000; }`,
    'figcaption { padding-top: 4px; }',
  ].join('\n');
  return `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>Side by side</title>\n<style>\n${style}\n</style>\n</head>\n<body>\n${rows.join('\n')}\n</body>\n</html>\n`;
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  const ratio = validate(options);
  const outDir = dirname(resolve(options.out));
  const src = input => relative(outDir, resolve(input)).split('\\').join('/');
  const rows = [];
  for (let index = 0; index < options.inputs.length; index += 2) {
    const [reference, render] = options.inputs.slice(index, index + 2);
    rows.push(`<div class="pair">${cell(src(reference), `Reference: ${basename(reference)}`)}${cell(src(render), `Render: ${basename(render)}`)}</div>`);
  }
  mkdirSync(outDir, { recursive: true });
  writeFileSync(options.out, page(rows, options, ratio));
  console.log(`wrote ${options.out}: ${rows.length} row${rows.length > 1 ? 's' : ''}, reference left, render right. Open it in a browser and screenshot it.`);
}

main();
