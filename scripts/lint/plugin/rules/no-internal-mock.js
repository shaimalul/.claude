/**
 * B2 Internal Mocking: mocking a production module couples the test to the
 * code's structure. Let the real code run and mock only at the boundary.
 */

const { mockTarget, isLocal, isAllowedLocal } = require('../mock-targets');

module.exports = {
  meta: {
    type: 'problem',
    docs: { description: 'Never mock an internal module; let the real code run' },
    messages: {
      internal:
        "Mocking internal module '{{target}}' couples the test to the code's structure. Let it run and mock only at the boundary (HTTP, DB, file I/O, time).",
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        const target = mockTarget(node);
        if (target === null || !isLocal(target) || isAllowedLocal(target)) return;
        context.report({ node, messageId: 'internal', data: { target } });
      },
    };
  },
};
