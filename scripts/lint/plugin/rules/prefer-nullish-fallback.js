/**
 * A numeric or boolean fallback uses `??`: `||` also replaces a valid 0 or false.
 */

const { calleeName } = require('../ast');

module.exports = {
  meta: {
    type: 'problem',
    docs: { description: 'Use ?? for numeric and boolean fallbacks' },
    messages: { nullish: "'|| {{value}}' replaces a valid 0 or false too. Use '?? {{value}}'." },
    schema: [],
  },
  create(context) {
    return {
      LogicalExpression(node) {
        const { right } = node;
        const isFallback = right.type === 'Literal' && ['number', 'boolean'].includes(typeof right.value);
        // parseInt(...) || 0 also replaces NaN, and a divisor || 1 replaces 0 on purpose
        const replacesNaN = node.left.type === 'CallExpression' && /^(?:parseInt|parseFloat|Number|Math\.\w+|Number\.\w+)$/.test(calleeName(node.left.callee));
        const isDivisor = node.parent.type === 'BinaryExpression' && ['/', '%'].includes(node.parent.operator) && node.parent.right === node;
        if (replacesNaN || isDivisor) return;
        if (node.operator === '||' && isFallback) context.report({ node, messageId: 'nullish', data: { value: String(right.value) } });
      },
    };
  },
};
