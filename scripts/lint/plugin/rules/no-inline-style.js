/**
 * No inline style object: styles live in CSS modules and variants are typed
 * props. Passing CSS custom properties (`--progress`) stays allowed, since that
 * is how a runtime value reaches the stylesheet, and so does forwarding a
 * `style` value a library hands in. React Native and email templates style
 * inline by design and are left alone.
 */

const INLINE_PLATFORMS = /^(?:react-native|@react-email\/|react-email|@react-pdf\/)/;

module.exports = {
  meta: {
    type: 'suggestion',
    docs: { description: 'No inline style prop; use CSS modules and typed variant props' },
    messages: { style: 'Inline style. Put the styles in the .module.scss file and expose variants as typed props; pass runtime values as CSS variables (--name).' },
    schema: [],
  },
  create(context) {
    let inlinePlatform = false;
    const isCssVariable = property => property.type === 'Property' && typeof property.key.value === 'string' && property.key.value.startsWith('--');
    return {
      ImportDeclaration(node) {
        inlinePlatform ||= INLINE_PLATFORMS.test(node.source.value);
      },
      JSXAttribute(node) {
        const value = node.value?.expression;
        if (inlinePlatform || node.name.name !== 'style' || value?.type !== 'ObjectExpression') return;
        if (value.properties.every(isCssVariable)) return;
        context.report({ node, messageId: 'style' });
      },
    };
  },
};
