/**
 * Tests drive interactions the way a user does, with user-event: fireEvent
 * skips the focus, hover, and keyboard events a real click or keystroke sends.
 */

const { calleeName } = require('../ast');

const INTERACTIONS = /^fireEvent\.(?:click|dblClick|change|input|keyDown|keyUp|keyPress|submit|focus|blur|mouseDown|mouseUp|pointerDown|pointerUp|paste|select)$/;

module.exports = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Use user-event, not fireEvent, for user interactions' },
    messages: { userEvent: '{{name}} skips the events a real user sends. Use `const user = userEvent.setup()` and `await user.click(...)` / `user.type(...)`.' },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        const name = calleeName(node.callee);
        // user-event cannot drive a range input; fireEvent.change is the way to set a slider
        const isSlider = /slider|range/i.test(context.sourceCode.getText(node.arguments[0] || node));
        if (INTERACTIONS.test(name) && !isSlider) context.report({ node, messageId: 'userEvent', data: { name } });
      },
    };
  },
};
