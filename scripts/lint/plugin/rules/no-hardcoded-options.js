/**
 * Options written out one by one in JSX drift from the type that lists the
 * same values. Define the options once as a const array, derive the type from
 * it, and map over it.
 */

const LITERAL_VALUE = attribute => attribute.type === 'JSXAttribute' && attribute.name.name === 'value' && attribute.value?.type === 'Literal' && attribute.value.value !== '';
const isLiteralOption = child => child.type === 'JSXElement' && child.openingElement.name.name === 'option' && child.openingElement.attributes.some(LITERAL_VALUE);

module.exports = {
  meta: {
    type: 'suggestion',
    scope: 'code',
    offInTests: true,
    docs: { description: 'Select options come from a const array, not hardcoded <option> elements' },
    messages: { hardcoded: "Hardcoded <option> values. Define them once (const SORT_OPTIONS = [...] as const), derive the type from it, and map over it." },
    schema: [],
  },
  create(context) {
    return {
      JSXElement(node) {
        if (node.children.filter(isLiteralOption).length >= 2) context.report({ node: node.openingElement, messageId: 'hardcoded' });
      },
    };
  },
};
