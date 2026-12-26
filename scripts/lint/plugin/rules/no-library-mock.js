/**
 * B1 Library Mocking: mocking a third-party package couples the test to that
 * library. Intercept at the boundary instead (MSW or nock for HTTP, a test
 * database for data).
 */

const { mockTarget, isBuiltin, isLocal } = require('../mock-targets');

module.exports = {
  meta: {
    type: 'problem',
    docs: { description: 'Never mock a third-party library; mock at the system boundary' },
    messages: {
      library:
        "Mocking library '{{target}}' fails the Library Swap Test. Intercept at the boundary: MSW or nock for HTTP, a test database for data.",
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        const target = mockTarget(node);
        if (target === null || isLocal(target) || isBuiltin(target)) return;
        context.report({ node, messageId: 'library', data: { target } });
      },
    };
  },
};
