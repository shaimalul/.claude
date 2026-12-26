/**
 * A small CSS and SCSS reader for the file rules: every declaration with its
 * line and the selectors and at-rules it sits in. Comments, strings, parens
 * (data URLs), and `#{}` interpolation never split a declaration. A custom
 * property (--x) comes back marked `custom`; SCSS variables ($x) are not declarations.
 */

/** Comments blanked out, line breaks kept */
const stripComments = text => text.replace(/\/\*[\s\S]*?\*\//g, match => match.replace(/[^\n]/g, ' ')).replace(/(^|[\s;{}])\/\/[^\n]*/g, '$1');

const DECLARATION = /^(--[\w-]+|(?:-(?:webkit|moz|ms|o)-)?[a-z][a-z-]*)\s*:\s*([\s\S]+?)\s*$/;

/** Tracks quotes, parens, and interpolation, so a brace or semicolon inside them is text */
function nestingTracker() {
  let quote = null;
  let depth = 0;
  return (char, previous) => {
    if (quote) {
      if (char === quote) quote = null;
    } else if (char === '"' || char === "'") quote = char;
    else if (char === '(' || (char === '{' && previous === '#')) depth += 1;
    else if ((char === ')' || char === '}') && depth > 0) {
      depth -= 1;
      return true;
    }
    return Boolean(quote) || depth > 0;
  };
}

/** Collects declarations as it is fed one character at a time, outside quotes and parens */
function collector() {
  const found = [];
  const stack = [];
  const blocks = [0];
  let opened = 0;
  let buffer = '';
  let line = 1;
  let start = 1;
  const flush = () => {
    const match = DECLARATION.exec(buffer.trim());
    if (match) found.push({ property: match[1], value: match[2].replace(/\s+/g, ' '), line: start, context: [...stack], block: blocks.at(-1), custom: match[1].startsWith('--') });
    buffer = '';
  };
  const structural = {
    '{': () => (stack.push(buffer.trim()), blocks.push(opened += 1), buffer = ''),
    '}': () => (flush(), stack.pop(), blocks.pop()),
    ';': flush,
  };
  const text = char => {
    if (!buffer.trim() && /\S/.test(char)) start = line;
    buffer += char;
  };
  const feed = (char, nested) => {
    if (nested) buffer += char;
    else (structural[char] || text)(char);
    if (char === '\n') line += 1;
  };
  return { feed, done: () => (flush(), found) };
}

/** Every declaration as { property, value, line, context, block }, in order; context lists the enclosing selectors, block numbers the rule it sits in */
function declarations(text) {
  const inside = nestingTracker();
  const { feed, done } = collector();
  let previous = '';
  for (const char of stripComments(text)) {
    feed(char, inside(char, previous));
    previous = char;
  }
  return done();
}

module.exports = { declarations };
