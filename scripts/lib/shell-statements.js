/**
 * A small shell scanner for the guards: split a command line into
 * statements (at ; && || & and newlines), each statement into pipeline parts
 * (at |), and a part into words (at whitespace). Quotes, $(...), `...`, and
 * ( ... ) are kept whole, so an operator inside them never splits.
 */

const OPENERS = { '(': ')', '{': '}' };

/** Indices where `text` splits at top level, and the operator found there */
function topLevelOperators(text, isOperator) {
  const found = [];
  const stack = [];
  let quote = '';
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quote) {
      if (char === '\\' && quote === '"') index += 1;
      else if (char === quote) quote = '';
      continue;
    }
    if (char === '\\') index += 1;
    else if (char === '"' || char === "'" || char === '`') quote = char;
    else if (OPENERS[char]) stack.push(OPENERS[char]);
    else if (char === stack.at(-1)) stack.pop();
    else if (!stack.length) {
      const length = isOperator(text, index);
      if (length) {
        found.push({ index, length });
        index += length - 1;
      }
    }
  }
  return found;
}

function splitAt(text, isOperator) {
  const parts = [];
  let start = 0;
  topLevelOperators(text, isOperator).forEach(({ index, length }) => {
    parts.push(text.slice(start, index));
    start = index + length;
  });
  return [...parts, text.slice(start)].map(part => part.trim()).filter(Boolean);
}

const statementOperator = (text, index) => {
  const two = text.slice(index, index + 2);
  if (two === '&&' || two === '||' || two === ';;') return 2;
  const char = text[index];
  if (char === ';' || char === '\n') return 1;
  return char === '&' && text[index - 1] !== '>' && text[index + 1] !== '>' && text[index - 1] !== '&' ? 1 : 0;
};
const pipeOperator = (text, index) => (text[index] === '|' && text[index + 1] !== '|' && text[index - 1] !== '|' && text[index - 1] !== '>' ? 1 : 0);
const space = (text, index) => (/\s/.test(text[index]) ? 1 : 0);

/** Statements of a command line, each a list of pipeline parts */
const statementsOf = command => splitAt(command, statementOperator).map(statement => splitAt(statement, pipeOperator));
const wordsOf = part => splitAt(part, space);

/** The inner text of a subshell `( ... )`, or null */
const subshellBody = part => (/^\(.*\)$/s.test(part) && !part.startsWith('((') ? part.slice(1, -1) : null);

/** The index of the `)` closing the `(` at `open`, or -1 */
function closingParen(text, open) {
  let depth = 0;
  for (let index = open; index < text.length; index += 1) {
    if (text[index] === '(') depth += 1;
    if (text[index] === ')' && --depth === 0) return index;
  }
  return -1;
}

/** Every $(...), `...`, and <(...) body in `text`, outermost first */
function substitutionsIn(text) {
  const bodies = [];
  for (let index = 0; index < text.length; index += 1) {
    const opener = text.slice(index, index + 2);
    if (opener === '$(' || opener === '<(' || opener === '>(') {
      const end = closingParen(text, index + 1);
      if (end > index) bodies.push(text.slice(index + 2, end));
    } else if (text[index] === '`') {
      const end = text.indexOf('`', index + 1);
      if (end > index) bodies.push(text.slice(index + 1, end));
      index = end > index ? end : index;
    }
  }
  return bodies;
}

module.exports = { statementsOf, wordsOf, subshellBody, substitutionsIn };
