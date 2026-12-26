/**
 * State derived from props or other state is computed during render. An
 * effect whose only job is to copy its dependencies into state adds a render
 * and a stale frame.
 */

const { calleeName, rootName, walk, isEffectCall, isFunction } = require('../ast');

const STATE_HOOK = /^(?:React\.)?useState$/;

/** The statements of the callback when every one calls a useState setter, else null */
function setterCalls(callback, setters) {
  const body = callback.body.type === 'BlockStatement' ? callback.body.body : [{ type: 'ExpressionStatement', expression: callback.body }];
  const calls = body.map(statement => statement.type === 'ExpressionStatement' && statement.expression);
  return calls.length && calls.every(call => call?.type === 'CallExpression' && setters.has(calleeName(call.callee))) ? calls : null;
}

// Array methods whose callback runs at once and returns a value, so the result is still derived
const ARRAY_READS = new Set(['map', 'filter', 'reduce', 'reduceRight', 'flatMap', 'find', 'findIndex', 'findLast', 'some', 'every', 'toSorted']);

const isArrayCallback = node =>
  isFunction(node) && node.parent.type === 'CallExpression' && node.parent.callee.type === 'MemberExpression' && ARRAY_READS.has(node.parent.callee.property.name);

/** Whether the setters only transform their dependencies: no async work, and no callbacks but an array method's */
function onlyReadsDeps(context, calls, deps) {
  let pure = true;
  let readsDep = false;
  calls.flatMap(call => call.arguments).forEach(argument => walk(context, argument, node => {
    if (node.type === 'AwaitExpression' || node.type === 'YieldExpression' || (isFunction(node) && !isArrayCallback(node))) pure = false;
    if ((node.type === 'Identifier' || node.type === 'MemberExpression') && deps.has(rootName(node))) readsDep = true;
  }));
  return pure && readsDep;
}

module.exports = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Derive values during render instead of copying them into state in an effect' },
    messages: { derived: 'This effect only copies its dependencies into state. Compute the value during render (or useMemo) instead.' },
    schema: [],
  },
  create(context) {
    const setters = new Set();
    return {
      VariableDeclarator(node) {
        const setter = node.id.type === 'ArrayPattern' && node.id.elements[1];
        if (setter?.type === 'Identifier' && node.init?.type === 'CallExpression' && STATE_HOOK.test(calleeName(node.init.callee))) setters.add(setter.name);
      },
      CallExpression(node) {
        const [callback, depsArray] = node.arguments;
        if (!isEffectCall(node) || !isFunction(callback) || depsArray?.type !== 'ArrayExpression' || !depsArray.elements.length) return;
        const calls = setterCalls(callback, setters);
        const deps = new Set(depsArray.elements.filter(Boolean).map(rootName));
        if (calls && onlyReadsDeps(context, calls, deps)) context.report({ node, messageId: 'derived' });
      },
    };
  },
};
