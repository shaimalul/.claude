/**
 * AST helpers the test-file rules share: which call declares a test, the test
 * a node sits in, the `expect(...)` chain a matcher belongs to, and Testing
 * Library queries.
 */

const { calleeName, isFunction, walk, some } = require('./ast');

const TEST_CALLS = /^(?:it|test|specify)(?:\.(?:concurrent|each|failing|sequential|only|skip))*$/;
// A Testing Library query, bare or on screen / within(...): `screen.getByText` -> by 'Text'
const QUERY = /(?:^|\.)(get|query|find)(All)?By(\w+)$/;

const isTestCall = node => node?.type === 'CallExpression' && TEST_CALLS.test(calleeName(node.callee));

/** The callback a test call runs */
const callbackOf = call => call.arguments.find(isFunction);

/** The test or hook call whose callback holds `node`, or null */
function enclosingCall(node, isCall) {
  for (let child = node, parent = node.parent; parent; child = parent, parent = parent.parent) {
    if (isCall(parent) && callbackOf(parent) === child) return parent;
  }
  return null;
}

/** The parsed query of a call: { kind: 'get', all: false, by: 'Text' }, or null */
function queryOf(node) {
  if (node?.type !== 'CallExpression') return null;
  const match = QUERY.exec(calleeName(node.callee));
  return match && { kind: match[1], all: Boolean(match[2]), by: match[3] };
}

/** The `expect(...)` call a matcher chain starts from, or null */
function expectCallOf(node) {
  if (node.type === 'CallExpression') return calleeName(node.callee) === 'expect' ? node : expectCallOf(node.callee);
  return node.type === 'MemberExpression' ? expectCallOf(node.object) : null;
}

/** The member names after `expect(x)`: ['not', 'toBeNull'] for `expect(x).not.toBeNull()` */
function matcherChain(expectCall) {
  const chain = [];
  for (let member = expectCall.parent; member?.type === 'MemberExpression'; member = member.parent) chain.push(member.property.name);
  return chain;
}

/** The value under test, unwrapped from `await`: the query in `expect(await screen.findByText(...))` */
const subjectOf = expectCall => {
  const subject = expectCall.arguments[0];
  return subject?.type === 'AwaitExpression' ? subject.argument : subject;
};

/** Every `expect(...)` call under a node */
function expectsIn(context, node) {
  const calls = [];
  walk(context, node, child => {
    if (child.type === 'CallExpression' && child.callee.type === 'Identifier' && child.callee.name === 'expect') calls.push(child);
  });
  return calls;
}

/** Whether a getBy or findBy query runs under a node: it throws when the element is missing, so it asserts too */
const hasQueryAssertion = (context, node) => some(context, node, child => ['get', 'find'].includes(queryOf(child)?.kind));

module.exports = { isTestCall, callbackOf, enclosingCall, queryOf, expectCallOf, matcherChain, subjectOf, expectsIn, hasQueryAssertion };
