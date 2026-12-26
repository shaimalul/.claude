/**
 * A small YAML reader for the subset Kubernetes manifests use: block maps and
 * sequences, scalars, flow values kept as text, block scalars skipped, and
 * several documents per file. Every map remembers its line (LINE) and the line
 * of each key (KEY_LINES), so a rule can point at it. A document it cannot
 * read comes back as null.
 */

const LINE = Symbol('line');
const KEY_LINES = Symbol('keyLines');

/** Meaningful lines as { indent, text, line }: comments and blank lines dropped */
function tokenize(lines, firstLine) {
  return lines.map((content, index) => {
    const code = content.replace(/(^|\s)#.*$/, '$1').replace(/\s+$/, '');
    return { indent: code.search(/\S/), text: code.trim(), line: firstLine + index };
  }).filter(token => token.text);
}

const scalar = value => value.replace(/^(["'])(.*)\1$/, '$2');
const isItem = token => token.text === '-' || token.text.startsWith('- ');
const KEY = /^((?:"[^"]*"|'[^']*'|[^\s:][^:]*?)):(?:\s+(.*))?$/;

/** Skip the lines of a block scalar (| or >) that belong to the line at `indent` */
function skipBlockScalar(tokens, index, indent) {
  let next = index;
  while (next < tokens.length && tokens[next].indent > indent) next += 1;
  return next;
}

function parseValue(tokens, index, parentIndent, rest) {
  if (rest !== undefined && /^[|>][-+0-9]*$/.test(rest)) return [rest, skipBlockScalar(tokens, index, parentIndent)];
  if (rest !== undefined) return [scalar(rest), index];
  const next = tokens[index];
  if (next && (next.indent > parentIndent || (next.indent === parentIndent && isItem(next)))) return parseBlock(tokens, index);
  return [null, index];
}

function parseMap(tokens, start) {
  const indent = tokens[start].indent;
  const map = { [LINE]: tokens[start].line, [KEY_LINES]: {} };
  let index = start;
  while (index < tokens.length && tokens[index].indent === indent && !isItem(tokens[index])) {
    const match = KEY.exec(tokens[index].text);
    if (!match) throw new Error(`not a key: ${tokens[index].text}`);
    const [value, next] = parseValue(tokens, index + 1, indent, match[2]);
    map[scalar(match[1])] = value;
    map[KEY_LINES][scalar(match[1])] = tokens[index].line;
    index = next;
  }
  return [map, index];
}

function parseSequence(tokens, start) {
  const indent = tokens[start].indent;
  const list = [];
  let index = start;
  while (index < tokens.length && tokens[index].indent === indent && isItem(tokens[index])) {
    const rest = tokens[index].text.slice(1).trimStart();
    if (!rest) {
      const [value, next] = parseValue(tokens, index + 1, indent);
      list.push(value);
      index = next;
    } else if (KEY.test(rest) && !/^["'[{]/.test(rest)) {
      const inline = { ...tokens[index], indent: indent + tokens[index].text.indexOf(rest), text: rest };
      const [value, next] = parseMap([...tokens.slice(0, index), inline, ...tokens.slice(index + 1)], index);
      list.push(value);
      index = next;
    } else {
      list.push(scalar(rest));
      index += 1;
    }
  }
  return [list, index];
}

function parseBlock(tokens, index) {
  return isItem(tokens[index]) ? parseSequence(tokens, index) : parseMap(tokens, index);
}

/** The documents of a YAML file; null for one this reader cannot follow */
function parseDocuments(text) {
  const documents = [{ first: 1, lines: [] }];
  text.split('\n').forEach((content, index) => {
    if (/^(?:---|\.\.\.)(?:\s|$)/.test(content)) documents.push({ first: index + 2, lines: [] });
    else documents.at(-1).lines.push(content);
  });
  return documents.map(({ first, lines }) => {
    const tokens = tokenize(lines, first);
    if (!tokens.length) return null;
    try {
      return parseBlock(tokens, 0)[0];
    } catch {
      return null;
    }
  });
}

module.exports = { parseDocuments, LINE, KEY_LINES };
