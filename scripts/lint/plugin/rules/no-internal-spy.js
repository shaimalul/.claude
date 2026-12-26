/**
 * B3 Implementation-Coupled Assertions: a spy on a service, a library, or a
 * client tests how the code works, not what it returns. A spy whose target
 * starts from a global (console, Date, window, a DOM prototype) or a Node built-in
 * module is a spy on the system boundary and stays allowed. A spy on a language
 * built-in (Array.prototype.reduce, JSON.parse) is not: it tests how the code computes.
 */

const { builtinModules } = require('module');
const { calleeName, rootName } = require('../ast');

const SPY_CALLS = new Set(['vi.spyOn', 'jest.spyOn', 'sinon.spy', 'sinon.stub', 'mock.method']);
const BUILTINS = new Set(builtinModules.flatMap(name => [name, `node:${name}`]));
// Language built-ins: how the code computes, never a boundary (Math stays allowed for Math.random)
const LANGUAGE = new Set(['Array', 'Object', 'String', 'Number', 'Boolean', 'JSON', 'Promise', 'Map', 'Set', 'Reflect', 'RegExp']);

/** The declared variable a name refers to from `node`, or null for a global */
function variableOf(context, node, name) {
  for (let scope = context.sourceCode.getScope(node); scope; scope = scope.upper) {
    const variable = scope.set.get(name);
    if (variable?.defs.length) return variable;
  }
  return null;
}

/** Whether the spy target is a boundary: a global, or an import from a Node built-in */
function isBoundary(context, node, name) {
  if (LANGUAGE.has(name)) return false;
  const variable = variableOf(context, node, name);
  if (!variable) return true;
  const def = variable.defs[0];
  return def.type === 'ImportBinding' && BUILTINS.has(def.parent.source.value);
}

module.exports = {
  meta: {
    type: 'problem',
    docs: { description: 'Never spy on internal code or a library; assert on outputs' },
    messages: {
      spy: "Spying on '{{name}}' asserts how the code works. Assert on the output, the rendered UI, or the HTTP response instead.",
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (!SPY_CALLS.has(calleeName(node.callee))) return;
        const target = node.arguments[0];
        const name = target && rootName(target);
        if (!name || name === 'this' || isBoundary(context, node, name)) return;
        context.report({ node, messageId: 'spy', data: { name: context.sourceCode.getText(target) } });
      },
    };
  },
};
