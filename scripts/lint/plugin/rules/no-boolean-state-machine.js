/**
 * Loading, error, and success flags in separate useState booleans allow
 * impossible combinations (loading and failed at once). Hold them in one
 * discriminated union: { status: 'idle' | 'loading' | 'success' | 'error' }.
 */

const { calleeName, isFunction } = require('../ast');

const FAMILIES = [
  // in progress: loading, isSaving, isExporting
  /^(?:is)?[A-Za-z]*ing$|^(?:is)?Pending$/i,
  /^(?:is|has)?(?:Error|Errored|Failed|Failure)$/i,
  /^(?:is|has)?(?:Success|Succeeded|Done|Completed?|Loaded|Saved|Sent)$/i,
];

/** Names of boolean useState values declared directly in a function body */
function booleanStates(fn) {
  const statements = fn.body.type === 'BlockStatement' ? fn.body.body : [];
  return statements.filter(statement => statement.type === 'VariableDeclaration').flatMap(statement => statement.declarations).filter(({ id, init }) => {
    if (init?.type !== 'CallExpression' || !/^(?:React\.)?useState$/.test(calleeName(init.callee))) return false;
    const isBoolean = (init.typeArguments ?? init.typeParameters)?.params[0]?.type === 'TSBooleanKeyword' || typeof init.arguments[0]?.value === 'boolean';
    return isBoolean && id.type === 'ArrayPattern' && id.elements[0]?.type === 'Identifier';
  }).map(({ id }) => id.elements[0]);
}

module.exports = {
  meta: {
    type: 'suggestion',
    scope: 'code',
    docs: { description: 'Exclusive async states are one union, not several booleans' },
    messages: { machine: "Booleans {{names}} describe one request's status and allow impossible mixes. Use one state: useState<State>({ status: 'idle' }) with a discriminated union." },
    schema: [],
  },
  create(context) {
    const check = fn => {
      if (!isFunction(fn) || fn.body.type !== 'BlockStatement') return;
      const states = booleanStates(fn);
      const matched = states.filter(state => FAMILIES.some(family => family.test(state.name)));
      const families = new Set(matched.map(state => FAMILIES.findIndex(family => family.test(state.name))));
      if (families.size >= 2) context.report({ node: matched[1], messageId: 'machine', data: { names: matched.map(state => state.name).join(', ') } });
    };
    return { FunctionDeclaration: check, FunctionExpression: check, ArrowFunctionExpression: check };
  },
};
