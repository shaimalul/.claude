/**
 * Replacing fetch with a stub couples the test to the HTTP client: swap fetch
 * for axios and the test breaks though the requests are the same. Intercept
 * the request at the network boundary instead.
 */

const { calleeName, staticString, some } = require('../ast');

const GLOBALS = /^(?:global|globalThis|window|self)$/;
const SPY_CALLS = /^(?:vi|jest)\.spyOn$/;

const isGlobalFetch = node =>
  node?.type === 'MemberExpression' && GLOBALS.test(calleeName(node.object)) && (node.property.name === 'fetch' || node.property.value === 'fetch');

/** A function whose body calls one of `originals`: a shim around the real fetch (a base URL, a header), not a stub */
function wrapsOriginal(context, node, originals) {
  if (node.type !== 'ArrowFunctionExpression' && node.type !== 'FunctionExpression') return false;
  return some(context, node.body, child => child.type === 'CallExpression' && child.callee.type === 'Identifier' && originals.has(child.callee.name));
}

/** `vi.stubGlobal('fetch', ...)` or `vi.spyOn(window, 'fetch')` */
function stubsFetch(node) {
  const name = calleeName(node.callee);
  const [first, second] = node.arguments;
  if (name === 'vi.stubGlobal') return staticString(first) === 'fetch';
  return SPY_CALLS.test(name) && GLOBALS.test(calleeName(first ?? {})) && staticString(second) === 'fetch';
}

module.exports = {
  meta: {
    type: 'problem',
    scope: 'test',
    docs: { description: 'Intercept HTTP with MSW or nock, never stub fetch' },
    messages: {
      fetch: 'Stubbing fetch fails the Library Swap Test. Intercept the request: MSW `server.use(http.get(url, () => HttpResponse.json(data)))` in the browser or jsdom, nock in Node.',
    },
    schema: [],
  },
  create(context) {
    // Variables that hold the real fetch, so `global.fetch = originalFetch` restores rather than stubs
    const originals = new Set();
    return {
      VariableDeclarator(node) {
        if (isGlobalFetch(node.init) && node.id.type === 'Identifier') originals.add(node.id.name);
      },
      AssignmentExpression(node) {
        const restores = node.right.type === 'Identifier' && originals.has(node.right.name);
        if (isGlobalFetch(node.left) && !restores && !wrapsOriginal(context, node.right, originals)) context.report({ node, messageId: 'fetch' });
      },
      CallExpression(node) {
        if (stubsFetch(node)) context.report({ node, messageId: 'fetch' });
      },
    };
  },
};
