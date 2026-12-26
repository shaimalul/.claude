/**
 * N1 Render-Only Tests: a test with no real assertion only proves the code
 * does not throw. `expect(x).toBeTruthy()` on a render result counts as none.
 */

const { calleeName } = require('../ast');
const { isTestCall, callbackOf, expectCallOf, matcherChain } = require('../test-ast');

// Calls that assert: expect/assert/should chains, supertest's .expect, Testing Library getBy/findBy, and helpers named expect*/assert*
const ASSERTS = /(?:^|\.)(?:expect\w*|assert\w*|should|verify\w*)(?:\.|$)|(?:^|\.)(?:getBy|getAllBy|findBy|findAllBy)\w+$/;
const WEAK_MATCHERS = new Set(['toBeTruthy', 'toBeDefined', 'toBeInTheDocument']);

/** True when an expect() chain only checks that the render result exists */
function isWeakExpect(node) {
  const call = expectCallOf(node);
  if (!call) return false;
  const subject = call.arguments[0];
  const isContainer = subject?.type === 'Identifier' && /^(?:container|wrapper|component|result|rendered|view|baseElement)$/.test(subject.name);
  const chain = matcherChain(call);
  return isContainer && !chain.includes('not') && WEAK_MATCHERS.has(chain.at(-1));
}

/** Whether any call inside `body` is a real assertion */
function hasAssertion(context, body) {
  let found = false;
  const visit = node => {
    if (found || !node || typeof node.type !== 'string') return;
    if (node.type === 'CallExpression') {
      const name = calleeName(node.callee);
      if (ASSERTS.test(name) && !isWeakExpect(node)) found = true;
    }
    for (const key of context.sourceCode.visitorKeys[node.type] || []) {
      const child = node[key];
      if (Array.isArray(child)) child.forEach(visit);
      else visit(child);
    }
  };
  visit(body);
  return found;
}

module.exports = {
  meta: {
    type: 'problem',
    docs: { description: 'Every test asserts on observable behaviour' },
    messages: {
      noAssertion: 'This test asserts nothing real, so it only proves the code does not throw. Assert on output, rendered text, or the response.',
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        const fn = isTestCall(node) && callbackOf(node);
        if (fn && !hasAssertion(context, fn.body)) context.report({ node, messageId: 'noAssertion' });
      },
    };
  },
};
