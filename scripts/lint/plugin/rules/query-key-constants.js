/**
 * React Query keys start from one shared constant (QUERY_KEYS.USERS), so a
 * query and the invalidation that refreshes it cannot drift apart by a typo.
 */

const { calleeName, staticString } = require('../ast');

const QUERY_CALLS = /(?:^|\.)(?:useQuery|useInfiniteQuery|useSuspenseQuery|useQueries|useMutation|invalidateQueries|refetchQueries|removeQueries|resetQueries|cancelQueries|getQueryData|setQueryData|prefetchQuery|fetchQuery|ensureQueryData)$/;
const KEY_PROPERTIES = new Set(['queryKey', 'mutationKey']);

/** The key arrays a query call receives: the first argument when it is an array, or a queryKey/mutationKey option */
function keyArrays(node) {
  const [first] = node.arguments;
  if (first?.type === 'ArrayExpression') return [first];
  return node.arguments.filter(arg => arg.type === 'ObjectExpression')
    .flatMap(arg => arg.properties.filter(property => KEY_PROPERTIES.has(property.key?.name) && property.value.type === 'ArrayExpression').map(property => property.value));
}

module.exports = {
  meta: {
    type: 'suggestion',
    scope: 'code',
    docs: { description: 'React Query keys start from a shared constant, not a string literal' },
    messages: { literal: "Query key starts with the literal '{{key}}'. Start it from the shared constant (QUERY_KEYS.X in one queryKeys module), so queries and invalidations match." },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (!QUERY_CALLS.test(calleeName(node.callee))) return;
        for (const keys of keyArrays(node)) {
          const key = staticString(keys.elements[0]);
          if (key !== null) context.report({ node: keys.elements[0], messageId: 'literal', data: { key } });
        }
      },
    };
  },
};
