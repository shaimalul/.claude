/**
 * A React key comes from the data, not from the item's position: an index key
 * moves state and DOM to the wrong row when the list is reordered, filtered,
 * or has an item inserted. A placeholder list whose callback never reads its
 * item (skeleton rows) has no id, so the index is its key.
 */

const { isFunction, walk } = require('../ast');

/** Whether the callback reads its item; a placeholder list (`Array.from({ length: 3 }, (_, i) => ...)`) has no id to key on */
function readsItem(context, callback) {
  const [item] = callback.params;
  if (item?.type !== 'Identifier') return true;
  const variable = context.sourceCode.getDeclaredVariables(callback).find(candidate => candidate.name === item.name);
  return Boolean(variable?.references.length);
}

/** The index parameter names of the iteration callbacks around `node` that read their item */
function indexParams(context, node) {
  const names = new Set();
  for (let current = node.parent; current; current = current.parent) {
    const isCallback = isFunction(current) && current.parent?.type === 'CallExpression' && current.parent.arguments.includes(current);
    if (isCallback && current.params[1]?.type === 'Identifier' && readsItem(context, current)) names.add(current.params[1].name);
  }
  return names;
}

/** Whether the key value is built only from an index: `i`, `String(i)`, `` `row-${i}` ``, `'row' + i` */
function onlyIndex(context, expression, indexes) {
  const identifiers = [];
  walk(context, expression, child => {
    if (child.type === 'Identifier' && !(child.parent?.type === 'CallExpression' && child.parent.callee === child)) identifiers.push(child.name);
  });
  return identifiers.length > 0 && identifiers.every(name => indexes.has(name));
}

module.exports = {
  meta: {
    type: 'problem',
    scope: 'code',
    offInTests: true,
    docs: { description: 'React keys come from the data, never the array index' },
    messages: { index: 'Key built from the array index. Use a stable id from the item (item.id); an index key breaks when the list is reordered or filtered.' },
    schema: [],
  },
  create(context) {
    return {
      JSXAttribute(node) {
        if (node.name.name !== 'key' || node.value?.type !== 'JSXExpressionContainer') return;
        const indexes = indexParams(context, node);
        if (indexes.size && onlyIndex(context, node.value.expression, indexes)) context.report({ node, messageId: 'index' });
      },
    };
  },
};
