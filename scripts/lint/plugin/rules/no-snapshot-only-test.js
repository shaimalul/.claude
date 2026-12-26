/**
 * A test whose only assertion is a snapshot proves nothing a reviewer can
 * read: any change re-records it, and nobody reads the diff. Assert on the
 * text, role, or value the behaviour produces.
 */

const { isTestCall, callbackOf, matcherChain, expectsIn, hasQueryAssertion } = require('../test-ast');

const SNAPSHOT = /^to(?:Match|ThrowErrorMatching)(?:Inline|File)?Snapshot$/;

module.exports = {
  meta: {
    type: 'suggestion',
    scope: 'test',
    docs: { description: 'A snapshot is never the only assertion of a test' },
    messages: {
      snapshot: 'This test asserts only a snapshot, which gets re-recorded on any change and read by nobody. Assert on the text, role, or value the behaviour produces.',
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        const callback = isTestCall(node) && callbackOf(node);
        if (!callback) return;
        const matchers = expectsIn(context, callback.body).map(call => matcherChain(call).at(-1) ?? '');
        const onlySnapshots = matchers.length > 0 && matchers.every(matcher => SNAPSHOT.test(matcher));
        if (onlySnapshots && !hasQueryAssertion(context, callback.body)) context.report({ node, messageId: 'snapshot' });
      },
    };
  },
};
