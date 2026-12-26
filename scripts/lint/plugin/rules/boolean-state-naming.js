/**
 * Boolean state reads as a yes/no question: isOpen, hasError, shouldShow.
 * A bare `open` or `loading` reads like an action or a noun.
 */

const { calleeName } = require('../ast');

const BOOLEAN_NAME = /^(?:is|has|should|can|did|was|were|will|are|does|show|hide|allow|enable|needs?)[A-Z0-9_]/;

const isBooleanState = init => {
  if (init?.type !== 'CallExpression' || !/^(?:React\.)?useState$/.test(calleeName(init.callee))) return false;
  const typed = (init.typeArguments ?? init.typeParameters)?.params[0]?.type === 'TSBooleanKeyword';
  return typed || typeof init.arguments[0]?.value === 'boolean';
};

const suggest = name => `is${name[0].toUpperCase()}${name.slice(1)}`;

module.exports = {
  meta: {
    type: 'suggestion',
    scope: 'code',
    offInTests: true,
    docs: { description: 'Boolean state is named is/has/should/can...' },
    messages: { name: "Boolean state '{{name}}' should read as a question. Name it '{{suggested}}' (or hasX, shouldX, canX)." },
    schema: [],
  },
  create(context) {
    return {
      VariableDeclarator(node) {
        const value = node.id.type === 'ArrayPattern' ? node.id.elements[0] : null;
        if (value?.type !== 'Identifier' || !isBooleanState(node.init) || BOOLEAN_NAME.test(value.name)) return;
        context.report({ node: value, messageId: 'name', data: { name: value.name, suggested: suggest(value.name) } });
      },
    };
  },
};
