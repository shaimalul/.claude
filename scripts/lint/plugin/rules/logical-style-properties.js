/**
 * JS style objects (inline styles, sx, styled objects, MUI theme overrides)
 * use logical keys, as the stylesheets do: `marginLeft` breaks a right-to-left
 * layout where `marginInlineStart` mirrors. A key whose mirror twin sits in the
 * same object with the same value is symmetric, so it stays allowed.
 */

// Stories are demo scaffolding, as config.js treats them for inline styles
const STORIES = /\.stor(?:y|ies)\.[jt]sx?$/;
const PHYSICAL = /^(margin|padding|border|scrollMargin|scrollPadding)(Left|Right)(Width|Color|Style)?$/;
const RADIUS = /^border(Top|Bottom)(Left|Right)Radius$/;
const DIRECTIONAL_VALUE = new Set(['textAlign', 'float', 'clear']);

const keyName = property => property.key?.name ?? property.key?.value;
const side = name => (name === 'Left' ? 'Start' : 'End');

function logicalKey(name) {
  const box = PHYSICAL.exec(name);
  if (box) return `${box[1]}Inline${side(box[2])}${box[3] || ''}`;
  const radius = RADIUS.exec(name);
  return radius && `border${radius[1] === 'Top' ? 'Start' : 'End'}${side(radius[2])}Radius`;
}

const mirrorOf = name => name.replace(/Left|Right/, match => (match === 'Left' ? 'Right' : 'Left'));
const sourceOf = (context, node) => context.sourceCode.getText(node);

module.exports = {
  meta: {
    type: 'problem',
    scope: 'code',
    offInTests: true,
    docs: { description: 'Logical style keys (marginInlineStart), never left/right ones, so the layout mirrors in RTL' },
    messages: {
      key: '{{name}} breaks RTL. Use {{logical}}.',
      value: "{{name}}: '{{value}}' breaks RTL. Use {{fix}}.",
    },
    schema: [],
  },
  create(context) {
    if (STORIES.test(context.filename)) return {};
    return {
      ObjectExpression(node) {
        const properties = node.properties.filter(property => property.type === 'Property' && !property.computed);
        const valueOf = name => properties.find(property => keyName(property) === name)?.value;
        for (const property of properties) {
          const name = keyName(property);
          const logical = typeof name === 'string' && logicalKey(name);
          const twin = logical && valueOf(mirrorOf(name));
          if (logical && !(twin && sourceOf(context, twin) === sourceOf(context, property.value))) {
            context.report({ node: property.key, messageId: 'key', data: { name, logical } });
          }
          const value = property.value.type === 'Literal' ? property.value.value : null;
          if (DIRECTIONAL_VALUE.has(name) && (value === 'left' || value === 'right')) {
            const fix = name === 'textAlign' ? "'start' or 'end'" : "'inline-start' or 'inline-end'";
            context.report({ node: property.value, messageId: 'value', data: { name, value, fix } });
          }
        }
      },
    };
  },
};
