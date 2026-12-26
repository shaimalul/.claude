/**
 * A variable that one test sets and another test only reads makes the second
 * test depend on the first running before it: it fails alone, in another
 * order, or in parallel. Set the value in each test or in beforeEach.
 */

const { isTestCall, enclosingCall } = require('../test-ast');
const { calleeName } = require('../ast');

const isResetHook = node => node?.type === 'CallExpression' && /^(?:beforeEach|afterEach)$/.test(calleeName(node.callee));

/** The first write in a test to a variable another test reads but never sets, or null */
function leakingWrite(variable) {
  const refs = variable.references.map(ref => ({ ref, test: enclosingCall(ref.identifier, isTestCall) }));
  if (refs.some(({ ref }) => ref.isWrite() && enclosingCall(ref.identifier, isResetHook))) return null;
  const writers = new Set(refs.filter(({ ref, test }) => test && ref.isWrite()).map(({ test }) => test));
  const readsElsewhere = refs.some(({ ref, test }) => test && ref.isRead() && !writers.has(test));
  if (!writers.size || !readsElsewhere) return null;
  return refs.find(({ ref, test }) => test && ref.isWrite()).ref.identifier;
}

/** Variables declared outside every test: at module level or in a describe callback */
const sharedVariables = scopeManager =>
  scopeManager.scopes.flatMap(scope => scope.variables).filter(variable => {
    const def = variable.defs[0];
    return def?.type === 'Variable' && def.parent.kind !== 'const' && !enclosingCall(def.node, isTestCall);
  });

module.exports = {
  meta: {
    type: 'problem',
    scope: 'test',
    docs: { description: 'No state shared between tests' },
    messages: {
      shared: "'{{name}}' is set in one test and read in another, so the tests depend on their order. Set it inside each test, or reset it in beforeEach.",
    },
    schema: [],
  },
  create(context) {
    return {
      'Program:exit'() {
        for (const variable of sharedVariables(context.sourceCode.scopeManager)) {
          const node = leakingWrite(variable);
          if (node) context.report({ node, messageId: 'shared', data: { name: variable.name } });
        }
      },
    };
  },
};
