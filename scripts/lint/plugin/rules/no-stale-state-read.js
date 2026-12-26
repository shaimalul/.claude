/**
 * A state variable keeps its old value for the rest of the closure after its
 * setter runs. Reading it there is a stale read: use the value you passed to
 * the setter, or an updater function. A field read (`pagination.size`) and a
 * statement that also reads the value passed to the setter (comparing new
 * with old) are left alone.
 */

const { calleeName, walk } = require('../ast');
const { componentAround } = require('../react-ast');

/** state name -> { setter, references } for each useState in the component */
function stateOf(context, component) {
  const states = new Map();
  const statements = component.body.type === 'BlockStatement' ? component.body.body : [];
  statements.filter(statement => statement.type === 'VariableDeclaration').flatMap(statement => statement.declarations).forEach(declarator => {
    const [value, setter] = declarator.id.type === 'ArrayPattern' ? declarator.id.elements : [];
    const isState = declarator.init?.type === 'CallExpression' && /^(?:React\.)?useState$/.test(calleeName(declarator.init.callee));
    if (!isState || value?.type !== 'Identifier' || setter?.type !== 'Identifier') return;
    const variable = context.sourceCode.getDeclaredVariables(declarator).find(item => item.name === value.name);
    states.set(setter.name, { name: value.name, references: new Set(variable.references.map(reference => reference.identifier)) });
  });
  return states;
}

const setterCall = statement => (statement.type === 'ExpressionStatement' && statement.expression.type === 'CallExpression' ? statement.expression : null);

/** Names the setter received: `setX(value)` -> value. A later statement that also reads them compares new with old on purpose */
function argumentNames(context, call, stateName) {
  const names = new Set();
  call.arguments.forEach(argument => walk(context, argument, node => node.type === 'Identifier' && node.name !== stateName && names.add(node.name)));
  return names;
}

function statementReads(context, statement, names) {
  let found = false;
  walk(context, statement, node => {
    found ||= node.type === 'Identifier' && names.has(node.name);
  });
  return found;
}

// `pagination.rowsPerPage` after setPagination({ ...pagination, page }) reads a field the setter kept
const isFieldRead = node => node.parent?.type === 'MemberExpression' && node.parent.object === node;

module.exports = {
  meta: {
    type: 'problem',
    scope: 'code',
    docs: { description: 'No reading a state variable after calling its setter in the same closure' },
    messages: { stale: "'{{name}}' is read after {{setter}}() in the same closure, so it still holds the old value. Use the value you passed to {{setter}}; if you mean the old value, read it into a const before calling {{setter}}." },
    schema: [],
  },
  create(context) {
    return {
      BlockStatement(block) {
        const component = componentAround(context, block);
        if (!component) return;
        const states = stateOf(context, component);
        const pending = new Map();
        for (const statement of block.body) {
          walk(context, statement, node => {
            const state = [...pending.values()].find(item => item.references.has(node));
            if (!state || isFieldRead(node) || statementReads(context, statement, state.passed)) return;
            context.report({ node, messageId: 'stale', data: { name: state.name, setter: state.setter } });
            pending.delete(state.setter);
          });
          const call = setterCall(statement);
          const setter = call ? calleeName(call.callee) : '';
          if (states.has(setter)) pending.set(setter, { ...states.get(setter), setter, passed: argumentNames(context, call, states.get(setter).name) });
        }
      },
    };
  },
};
