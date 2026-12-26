/**
 * Presence checks on a Testing Library query use jest-dom's
 * toBeInTheDocument. `expect(getBy...).toBeTruthy()` can never fail (getBy
 * throws first), and `toBeNull()` reads as a value check, not a UI check.
 */

const { queryOf, matcherChain, subjectOf } = require('../test-ast');

// The presence a matcher asserts, by its name and whether `.not` precedes it
const PRESENT = { toBeTruthy: true, toBeDefined: true, toBeFalsy: false, toBeNull: false, toBeUndefined: false };

module.exports = {
  meta: {
    type: 'suggestion',
    scope: 'test',
    needsPackage: '@testing-library/jest-dom',
    docs: { description: 'Assert presence with toBeInTheDocument' },
    messages: {
      presence: '{{matcher}} on a query result does not check the page. Use {{fix}} (jest-dom).',
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (node.callee.type !== 'Identifier' || node.callee.name !== 'expect') return;
        const query = queryOf(subjectOf(node));
        const chain = matcherChain(node);
        const matcher = chain.at(-1);
        if (!query || query.all || !Object.hasOwn(PRESENT, matcher)) return;
        const present = PRESENT[matcher] !== chain.includes('not');
        const fix = present ? '.toBeInTheDocument()' : '.not.toBeInTheDocument() on a queryBy* query';
        context.report({ node, messageId: 'presence', data: { matcher: chain.join('.'), fix } });
      },
    };
  },
};
