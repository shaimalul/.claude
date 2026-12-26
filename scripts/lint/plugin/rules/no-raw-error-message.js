/**
 * An error's `.message` is not rendered as UI text: it is developer text
 * ("Request failed with status code 500"), untranslated, and can carry backend
 * detail. Checked for `{error.message}` as a JSX child, where `error` is a
 * plain variable named like an error. Form validation errors (react-hook-form
 * `fieldState`, `formState`, `errors`, `FieldError`) hold user-facing text and
 * are left alone.
 */

const { findVariable } = require('../ast');

const ERROR_NAME = /^(?:e|err|error|\w+Error)$/;
const VALIDATION = /\b(?:FieldError|fieldState|formState|errors)\b/;

/** The source that declares the variable: its declarator, or the parameter it is destructured from */
function declarationText(variable, sourceCode) {
  const definition = variable?.defs[0];
  if (!definition) return '';
  if (definition.type !== 'Parameter') return sourceCode.getText(definition.node);
  const [start, end] = definition.name.range;
  const parameter = definition.node.params.find(param => param.range[0] <= start && end <= param.range[1]);
  return parameter ? sourceCode.getText(parameter) : '';
}

const isJsxChild = node => node.parent.type === 'JSXExpressionContainer' && ['JSXElement', 'JSXFragment'].includes(node.parent.parent.type);

module.exports = {
  meta: {
    type: 'problem',
    scope: 'code',
    offInTests: true,
    docs: { description: 'An error message is mapped to user text before it is rendered' },
    messages: { raw: '{{name}}.message is developer text: untranslated, and it can leak backend detail. Map the error to a translated message (the app\'s error handler, or a fixed i18n key) and keep .message for logs.' },
    schema: [],
  },
  create(context) {
    return {
      MemberExpression(node) {
        const { object, property } = node;
        if (node.computed || property.name !== 'message' || object.type !== 'Identifier' || !ERROR_NAME.test(object.name)) return;
        const outer = node.parent.type === 'ChainExpression' ? node.parent : node;
        if (!isJsxChild(outer)) return;
        const variable = findVariable(context.sourceCode.getScope(node), object.name);
        if (VALIDATION.test(declarationText(variable, context.sourceCode))) return;
        context.report({ node, messageId: 'raw', data: { name: object.name } });
      },
    };
  },
};
