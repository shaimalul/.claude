/**
 * Python rules from rules/python: type hints on every parameter and
 * return, custom exception classes instead of a bare Exception, and named
 * results (a dataclass or NamedTuple) instead of anonymous tuples.
 */

const { problem } = require('./common');

const UNANNOTATED_OK = /^(?:self|cls|\*|\/)$/;
const GENERIC_RAISE = /^\s*raise\s+(?:Base)?Exception\b/;
const TUPLE_ANNOTATION = /->\s*(?:tuple|Tuple)\b/;

/** Split on commas that are not inside brackets or strings */
function splitTopLevel(text) {
  const parts = [];
  let depth = 0;
  let quote = '';
  let current = '';
  for (const char of text) {
    if (quote) quote = char === quote ? '' : quote;
    else if (char === '"' || char === "'") quote = char;
    else if ('([{'.includes(char)) depth += 1;
    else if (')]}'.includes(char)) depth -= 1;
    if (char === ',' && depth === 0 && !quote) {
      parts.push(current);
      current = '';
    } else current += char;
  }
  return [...parts, current].map(part => part.trim()).filter(Boolean);
}

/** Function signatures as { line, params, returns }, joined across lines */
function signatures(lines) {
  const found = [];
  lines.forEach((content, index) => {
    if (!/^\s*(?:async\s+)?def\s+\w+\s*\(/.test(content)) return;
    let text = content;
    for (let next = index + 1; !/\)\s*(?:->[^:]+)?:\s*$/.test(text) && next < lines.length; next += 1) text += ` ${lines[next].trim()}`;
    const open = text.indexOf('(');
    const close = text.lastIndexOf(')');
    found.push({ line: index + 1, params: splitTopLevel(text.slice(open + 1, close)), returns: /\)\s*->/.test(text), signature: text });
  });
  return found;
}

function signatureProblems(signature) {
  const bare = signature.params.map(param => param.split('=')[0].trim()).filter(param => !UNANNOTATED_OK.test(param) && !param.includes(':'));
  const problems = [];
  if (bare.length || !signature.returns) {
    const missing = [...bare, ...(signature.returns ? [] : ['the return type'])].join(', ');
    problems.push(problem('py/type-hints', signature.line, `Add type hints for ${missing}.`));
  }
  if (TUPLE_ANNOTATION.test(signature.signature)) problems.push(problem('py/no-tuple-return', signature.line, 'Return a dataclass or NamedTuple, not an anonymous tuple.'));
  return problems;
}

function returnsTuple(content) {
  const value = /^\s*return\s+(.+?)\s*$/.exec(content)?.[1];
  if (!value) return false;
  const inner = /^\((.*)\)$/.exec(value)?.[1];
  return splitTopLevel(inner ?? value).length > 1;
}

function lintPython(text) {
  const lines = text.split('\n').map(content => content.replace(/\s#.*$|^\s*#.*$/, ''));
  const problems = signatures(lines).flatMap(signatureProblems);
  lines.forEach((content, index) => {
    if (GENERIC_RAISE.test(content)) problems.push(problem('py/custom-exception', index + 1, 'Raise an application-specific exception class, not a bare Exception.'));
    if (returnsTuple(content)) problems.push(problem('py/no-tuple-return', index + 1, 'Return a dataclass or NamedTuple, not an anonymous tuple.'));
  });
  return problems.sort((a, b) => a.line - b.line);
}

module.exports = { lintPython };
