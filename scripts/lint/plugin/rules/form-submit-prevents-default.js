/**
 * A `<form onSubmit>` handler calls `event.preventDefault()`. Without it the
 * browser also submits the form natively and reloads the page, which drops the
 * app state and cancels the request the handler started. Checked when the
 * handler is written inline or declared in the same file; a handler that
 * passes the event on, a prop, or a library call (`handleSubmit(onValid)`)
 * is trusted. A form with an `action` submits natively on purpose.
 */

const { isFunction, calleeName, findVariable } = require('../ast');
const { tagName, attribute } = require('../jsx');

/** The function an identifier names: a declaration, `const f = () => ...`, or `useCallback(() => ..., deps)` */
function declaredFunction(variable) {
  const definition = variable?.defs[0];
  if (definition?.type === 'FunctionName') return definition.node;
  const init = definition?.type === 'Variable' ? definition.node.init : null;
  if (isFunction(init)) return init;
  const isCallback = init?.type === 'CallExpression' && /^(?:React\.)?useCallback$/.test(calleeName(init.callee));
  return isCallback && isFunction(init.arguments[0]) ? init.arguments[0] : null;
}

function handlerOf(expression, scope) {
  if (isFunction(expression)) return expression;
  return expression?.type === 'Identifier' ? declaredFunction(findVariable(scope, expression.name)) : null;
}

/** True when the handler cannot prevent the native submit: no preventDefault, and the event is not passed on */
function missesPreventDefault(handler, sourceCode) {
  if (sourceCode.getText(handler.body).includes('preventDefault')) return false;
  const [event] = handler.params;
  if (!event) return true;
  if (event.type !== 'Identifier') return false;
  const parameter = sourceCode.getDeclaredVariables(handler).find(variable => variable.name === event.name);
  return parameter.references.length === 0;
}

module.exports = {
  meta: {
    type: 'problem',
    scope: 'code',
    offInTests: true,
    docs: { description: 'A form submit handler prevents the native submit' },
    messages: { prevent: 'This onSubmit handler never calls event.preventDefault(), so the browser also submits the form and reloads the page. Take the event and call event.preventDefault() first.' },
    schema: [],
  },
  create(context) {
    return {
      JSXOpeningElement(node) {
        const onSubmit = attribute(node, 'onSubmit');
        if (tagName(node.name) !== 'form' || !onSubmit || attribute(node, 'action')) return;
        const expression = onSubmit.value?.type === 'JSXExpressionContainer' ? onSubmit.value.expression : null;
        const handler = handlerOf(expression, context.sourceCode.getScope(node));
        if (handler && missesPreventDefault(handler, context.sourceCode)) context.report({ node: onSubmit, messageId: 'prevent' });
      },
    };
  },
};
