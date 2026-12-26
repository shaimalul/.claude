/**
 * Importing React's event types under their own names shadows the DOM globals
 * of the same name, so an `instanceof KeyboardEvent` check breaks at runtime.
 */

const DOM_EVENTS = new Set([
  'Event', 'KeyboardEvent', 'MouseEvent', 'FocusEvent', 'PointerEvent', 'TouchEvent', 'WheelEvent', 'DragEvent',
  'ClipboardEvent', 'CompositionEvent', 'InputEvent', 'UIEvent', 'AnimationEvent', 'TransitionEvent', 'SubmitEvent',
]);

module.exports = {
  meta: {
    type: 'problem',
    docs: { description: "Alias React event type imports so they don't shadow DOM globals" },
    messages: { shadow: "'{{name}}' from react shadows the DOM {{name}}. Import it as `type {{name}} as React{{name}}`." },
    schema: [],
  },
  create(context) {
    return {
      ImportDeclaration(node) {
        // A type-only import never shadows at runtime; using it as a value is a compile error instead
        if (node.source.value !== 'react' || node.importKind === 'type') return;
        node.specifiers
          .filter(item => item.type === 'ImportSpecifier' && item.importKind !== 'type' && DOM_EVENTS.has(item.imported.name) && item.local.name === item.imported.name)
          .forEach(item => context.report({ node: item, messageId: 'shadow', data: { name: item.imported.name } }));
      },
    };
  },
};
