/**
 * A child component gets a semantic callback prop (`onItemSelect`), never a
 * prop named after a setter or handler (`setSelectedItem`, `handleSave`) or a
 * useState setter under a non-callback name, so the child does not depend on
 * how the parent stores its state. `onChange={setTab}` stays allowed: the
 * child's API is still a callback.
 */

const { componentAround, isCustomElement, stateSetters } = require('../react-ast');

const SETTER_NAME = /^(?:set|handle)[A-Z]/;
const EVENT_PROP = /^on[A-Z]/;
// A component from a scoped package (@org/ui) has an API this code cannot rename
const SCOPED_PACKAGE = /^@[^/]+\/[^/]+/;
const CALLABLE = new Set(['Identifier', 'MemberExpression', 'ArrowFunctionExpression', 'FunctionExpression']);

module.exports = {
  meta: {
    type: 'suggestion',
    scope: 'code',
    offInTests: true,
    docs: { description: 'Pass semantic callbacks to children, never a useState setter' },
    messages: {
      setter: "useState setter '{{name}}' passed to <{{element}}>. Pass a handler instead: onX={handleX}, where handleX calls {{name}}.",
      name: "Prop '{{name}}' on <{{element}}> is named like a setter or handler. Name callback props onX (onItemSelect).",
    },
    schema: [],
  },
  create(context) {
    const packaged = new Set();
    return {
      ImportDeclaration(node) {
        if (SCOPED_PACKAGE.test(node.source.value)) node.specifiers.forEach(specifier => packaged.add(specifier.local.name));
      },
      JSXAttribute(node) {
        const opening = node.parent;
        if (opening.type !== 'JSXOpeningElement' || !isCustomElement(opening) || node.name.name === 'ref') return;
        const element = context.sourceCode.getText(opening.name);
        if (packaged.has(element.split('.')[0])) return;
        const value = node.value?.type === 'JSXExpressionContainer' ? node.value.expression : null;
        const owner = value?.type === 'Identifier' && componentAround(context, node);
        if (owner && !EVENT_PROP.test(node.name.name) && stateSetters(owner).has(value.name)) {
          context.report({ node, messageId: 'setter', data: { name: value.name, element } });
          return;
        }
        if (SETTER_NAME.test(node.name.name) && CALLABLE.has(value?.type)) context.report({ node, messageId: 'name', data: { name: node.name.name, element } });
      },
    };
  },
};
