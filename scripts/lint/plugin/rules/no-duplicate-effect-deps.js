/**
 * Two effects in one component with the same dependencies run on the same
 * trigger: combine them into one effect, or give each its own hook when they
 * are unrelated.
 */

const { isEffectCall } = require('../ast');
const { isComponent } = require('../react-ast');

const depsKey = (context, deps) => deps.elements.map(element => context.sourceCode.getText(element)).sort().join(',');

module.exports = {
  meta: {
    type: 'suggestion',
    scope: 'code',
    docs: { description: 'One effect per set of dependencies' },
    messages: { duplicate: 'Another effect in this component already runs on {{deps}}. Combine related work into one effect, or move unrelated work into its own custom hook.' },
    schema: [],
  },
  create(context) {
    const check = fn => {
      if (fn.body.type !== 'BlockStatement' || !isComponent(context, fn)) return;
      const seen = new Set();
      fn.body.body.map(statement => statement.type === 'ExpressionStatement' && statement.expression)
        .filter(call => call && isEffectCall(call) && call.arguments[1]?.type === 'ArrayExpression' && call.arguments[1].elements.length)
        .forEach(call => {
          const key = depsKey(context, call.arguments[1]);
          if (seen.has(key)) context.report({ node: call, messageId: 'duplicate', data: { deps: context.sourceCode.getText(call.arguments[1]) } });
          seen.add(key);
        });
    };
    return { FunctionDeclaration: check, FunctionExpression: check, ArrowFunctionExpression: check };
  },
};
