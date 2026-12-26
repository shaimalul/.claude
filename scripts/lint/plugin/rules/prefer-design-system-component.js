/**
 * In a project that depends on a design system, a native <button>, <input>,
 * <select>, or <textarea> skips the system's behavior, accessibility, and look.
 * The message names the system's component. Hidden and file inputs have no
 * system twin, and tests, test helpers, and stories are left alone.
 */

const { designSystemOf } = require('../design-systems');
const { tagName, literalAttribute } = require('../jsx');

const NATIVE = new Set(['button', 'input', 'select', 'textarea']);
const NO_TWIN = new Set(['hidden', 'file', 'submit', 'reset', 'image']);
// Stories and test helpers outside the test globs (__test__/, __mocks__/, *Mock.tsx)
const NOT_PRODUCT = /\.stor(?:y|ies)\.[jt]sx?$|\/__(?:test|mocks)__\/|Mocks?\.[jt]sx?$/;

function replacementFor(components, tag, opening) {
  if (tag !== 'input') return components[tag];
  const type = literalAttribute(opening, 'type') ?? 'text';
  if (NO_TWIN.has(type)) return null;
  return components.input[type] ?? components.input.default;
}

module.exports = {
  meta: {
    type: 'suggestion',
    scope: 'code',
    offInTests: true,
    docs: { description: 'Use the design system component instead of a native form element' },
    messages: { native: 'Native <{{tag}}> in a project that uses {{system}}. Use its {{component}}; check the name and props in the package types.' },
    schema: [],
  },
  create(context) {
    const system = NOT_PRODUCT.test(context.filename) ? null : designSystemOf(context.filename);
    if (!system) return {};
    return {
      JSXOpeningElement(node) {
        const tag = tagName(node.name);
        if (!NATIVE.has(tag)) return;
        const component = replacementFor(system.components, tag, node);
        if (component) context.report({ node, messageId: 'native', data: { tag, system: system.name, component } });
      },
    };
  },
};
