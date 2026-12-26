/**
 * Small AST helpers shared by the rules: the dotted name of a callee, and the
 * object a member chain starts from.
 */

/** `vi.mock` for `vi.mock(...)`, `it.concurrent.only` for `it.concurrent.only(...)`; '' when not a plain chain */
function calleeName(node) {
  if (node.type === 'Identifier') return node.name;
  if (node.type === 'MemberExpression' && !node.computed && node.property.type === 'Identifier') {
    const object = calleeName(node.object);
    return object ? `${object}.${node.property.name}` : '';
  }
  if (node.type === 'CallExpression') return calleeName(node.callee);
  return '';
}

/** The identifier a member chain starts from: `window` for `window.location.assign` */
function rootName(node) {
  if (node.type === 'Identifier') return node.name;
  if (node.type === 'MemberExpression') return rootName(node.object);
  if (node.type === 'ThisExpression') return 'this';
  return '';
}

/** The string value of a literal or a template with no expressions, else null */
function staticString(node) {
  if (!node) return null;
  if (node.type === 'Literal' && typeof node.value === 'string') return node.value;
  if (node.type === 'TemplateLiteral' && node.expressions.length === 0) return node.quasis[0].value.cooked;
  return null;
}

const isFunction = node =>
  ['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'].includes(node?.type);

/** Call `visit` on `node` and every node below it, using the parser's visitor keys */
function walk(context, node, visit) {
  if (!node || typeof node.type !== 'string') return;
  visit(node);
  for (const key of context.sourceCode.visitorKeys[node.type] || []) {
    const child = node[key];
    if (Array.isArray(child)) child.forEach(item => walk(context, item, visit));
    else walk(context, child, visit);
  }
}

/** Whether any node below `node` matches */
function some(context, node, predicate) {
  let found = false;
  walk(context, node, child => {
    found ||= predicate(child);
  });
  return found;
}

/** The variable `name` resolves to from `scope`, searching outward; null when it is a global */
function findVariable(scope, name) {
  for (let current = scope; current; current = current.upper) {
    const variable = current.set.get(name);
    if (variable) return variable;
  }
  return null;
}

const isEffectCall = node => node.type === 'CallExpression' && /^(?:React\.)?use(?:Layout)?Effect$/.test(calleeName(node.callee));
const isJsx = node => node.type === 'JSXElement' || node.type === 'JSXFragment';
const isComponentFile = filename => /\.[jt]sx$/.test(filename);
// A call that goes to the network: fetch, or an HTTP client (axios, ky, got) or one of its methods
const UPPER_SNAKE = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*$/;
const isHttpCall = name => /^(?:fetch|axios(?:\.\w+)?|ky(?:\.\w+)?|got(?:\.\w+)?)$/.test(name);

module.exports = { calleeName, rootName, staticString, isFunction, walk, some, findVariable, isEffectCall, isJsx, isComponentFile, isHttpCall, UPPER_SNAKE };
