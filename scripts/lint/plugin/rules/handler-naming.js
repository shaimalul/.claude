/**
 * A function a component declares and hands to an event prop is named
 * handleX (handleClick, handleSubmit), so a reader sees it is the handler.
 * Props passed through (onSave) and functions from hooks keep their names.
 */

const { isFunction } = require('../ast');
const { componentAround } = require('../react-ast');

const EVENT_PROP = /^on[A-Z]/;
const HANDLER_NAME = /^(?:handle|on)[A-Z]/;

/** The function `name` declared directly in the component body, or null */
function localFunction(component, name) {
  const statements = component.body.type === 'BlockStatement' ? component.body.body : [];
  for (const statement of statements) {
    if (statement.type === 'FunctionDeclaration' && statement.id?.name === name) return statement;
    if (statement.type !== 'VariableDeclaration') continue;
    const declarator = statement.declarations.find(item => item.id.type === 'Identifier' && item.id.name === name);
    if (declarator) return isFunction(declarator.init) ? declarator.init : null;
  }
  return null;
}

const suggest = name => `handle${name[0].toUpperCase()}${name.slice(1)}`;

module.exports = {
  meta: {
    type: 'suggestion',
    scope: 'code',
    offInTests: true,
    docs: { description: 'Event handlers a component declares are named handleX' },
    messages: { handler: "Handler '{{name}}' is passed to an event prop. Name it '{{suggested}}'." },
    schema: [],
  },
  create(context) {
    return {
      JSXAttribute(node) {
        if (!EVENT_PROP.test(node.name.name || '') || node.value?.type !== 'JSXExpressionContainer') return;
        const value = node.value.expression;
        if (value.type !== 'Identifier' || HANDLER_NAME.test(value.name)) return;
        const component = componentAround(context, node);
        if (component && localFunction(component, value.name)) {
          context.report({ node: value, messageId: 'handler', data: { name: value.name, suggested: suggest(value.name) } });
        }
      },
    };
  },
};
