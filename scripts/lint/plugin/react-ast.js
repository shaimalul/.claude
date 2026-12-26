/**
 * React AST helpers for the component rules: what counts as a component, and
 * the component a node sits in.
 */

const { calleeName, isFunction, some, isJsx } = require('./ast');

const PASCAL = /^[A-Z][A-Za-z0-9]*$/;
const WRAPPERS = /^(?:React\.)?(?:memo|forwardRef|observer)$/;

/** The name a function is known by: its id, its variable, or the variable of a memo()/forwardRef() around it */
function functionName(fn) {
  if (fn.id?.name) return fn.id.name;
  let holder = fn.parent;
  while (holder?.type === 'CallExpression' && WRAPPERS.test(calleeName(holder.callee))) holder = holder.parent;
  return holder?.type === 'VariableDeclarator' && holder.id.type === 'Identifier' ? holder.id.name : '';
}

/** A PascalCase function that renders JSX */
const isComponent = (context, fn) => isFunction(fn) && PASCAL.test(functionName(fn)) && some(context, fn.body, isJsx);

/** The nearest component function around `node`, or null */
function componentAround(context, node) {
  for (let current = node.parent; current; current = current.parent) {
    if (isComponent(context, current)) return current;
  }
  return null;
}

/** A JSX element named in PascalCase or with a dot (`Foo.Bar`): a component, not a DOM tag */
function isCustomElement(opening) {
  const { name } = opening;
  if (name.type === 'JSXMemberExpression') return true;
  return name.type === 'JSXIdentifier' && /^[A-Z]/.test(name.name);
}

/** Names of the setters from `const [x, setX] = useState()` in a function body */
function stateSetters(fn) {
  const setters = new Map();
  const statements = fn.body.type === 'BlockStatement' ? fn.body.body : [];
  for (const statement of statements) {
    if (statement.type !== 'VariableDeclaration') continue;
    for (const { id, init } of statement.declarations) {
      const isState = init?.type === 'CallExpression' && /^(?:React\.)?useState$/.test(calleeName(init.callee));
      if (isState && id.type === 'ArrayPattern' && id.elements[1]?.type === 'Identifier') setters.set(id.elements[1].name, id.elements[0]);
    }
  }
  return setters;
}

module.exports = { PASCAL, functionName, isComponent, componentAround, isCustomElement, stateSetters };
