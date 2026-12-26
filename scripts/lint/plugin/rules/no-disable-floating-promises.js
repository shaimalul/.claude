/**
 * A floating promise is marked on purpose with `void`, never by switching off
 * the rule that catches the unhandled ones.
 */

module.exports = {
  meta: {
    type: 'problem',
    docs: { description: 'Never disable no-floating-promises; mark an intentional floating promise with void' },
    messages: {
      disabled: 'Do not disable no-floating-promises. Write `void promise()` for a promise you mean to float, or await it.',
    },
    schema: [],
  },
  create(context) {
    return {
      Program() {
        context.sourceCode.getAllComments()
          .filter(comment => /eslint-disable[\s\S]*no-floating-promises/.test(comment.value))
          .forEach(comment => context.report({ loc: comment.loc, messageId: 'disabled' }));
      },
    };
  },
};
