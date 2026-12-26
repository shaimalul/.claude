/**
 * A React key must be stable across renders. A random or time-based key
 * remounts the element on every render.
 */

const { calleeName } = require('../ast');

const RANDOM = /(?:^|\.)(?:uuid|uuidv4|v4|nanoid|cuid|createId|randomUUID|random)$|^Date\.now$/;

module.exports = {
  meta: {
    type: 'problem',
    docs: { description: 'React keys come from stable data ids, never uuid() or random values' },
    messages: { random: 'Key {{name}}() changes on every render. Use a stable id from the data (item.id).' },
    schema: [],
  },
  create(context) {
    return {
      JSXAttribute(node) {
        if (node.name.name !== 'key' || node.value?.type !== 'JSXExpressionContainer') return;
        const { expression } = node.value;
        if (expression.type !== 'CallExpression') return;
        const name = calleeName(expression.callee);
        if (RANDOM.test(name)) context.report({ node, messageId: 'random', data: { name } });
      },
    };
  },
};
