/**
 * A response never carries an error's internals: `err.stack` at all, or the
 * `.message` of a caught error (`e`, `err`, `error`, `dbError`), which can say
 * "ECONNREFUSED db:5432". Checked in the arguments of `res.json/send/end/write`
 * (SSE included), `reply.send`, and `socket.send/emit` (WebSocket), nested
 * functions excluded. A message guarded by a check narrower than Error
 * (`err instanceof HttpError`, `isHttpError(err)`) is meant for the client and
 * passes. Log the detail; send a fixed message.
 */

const { calleeName, isFunction } = require('../ast');

const RESPONDERS = /^(?:(?:res|resp|response|reply|ctx)(?:\.status)?\.(?:json|jsonp|send|end|write)|(?:socket|ws|webSocket|client)\.(?:send|emit))$/;
const ERROR_NAME = /^(?:e|ex|err|error|exception|\w+Error)$/;

const isDetail = node => node.type === 'MemberExpression' && !node.computed && node.object.type === 'Identifier'
  && (node.property.name === 'stack' || (node.property.name === 'message' && ERROR_NAME.test(node.object.name)));

const BRANCHES = { IfStatement: 'consequent', ConditionalExpression: 'consequent', LogicalExpression: 'right' };
const narrowingTest = name => new RegExp(`\\b${name}\\s+instanceof\\s+(?!Error\\b)\\w|\\bis(?!(?:Native)?Error\\b)\\w+\\(\\s*${name}\\b`);

/** Whether the member sits in the branch of a check that narrows the error to a client-facing class */
function isNarrowed(sourceCode, member) {
  const pattern = narrowingTest(member.object.name);
  for (let child = member, node = member.parent; node && !isFunction(node); child = node, node = node.parent) {
    if (BRANCHES[node.type] && node[BRANCHES[node.type]] === child && pattern.test(sourceCode.getText(node.test ?? node.left))) return true;
  }
  return false;
}

/** The error-detail member expressions in an argument, not descending into functions */
function detailIn(keys, node) {
  if (!node || typeof node.type !== 'string' || isFunction(node)) return [];
  if (isDetail(node)) return [node];
  return (keys[node.type] || []).flatMap(key => [node[key]].flat()).flatMap(child => detailIn(keys, child));
}

module.exports = {
  meta: {
    type: 'problem',
    scope: 'code',
    offInTests: true,
    docs: { description: 'Responses never carry error messages or stacks' },
    messages: { detail: '{{text}} goes to the client and can leak internals (hosts, queries, paths). Log it (logger.error) and send a fixed message from the error constants.' },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (!RESPONDERS.test(calleeName(node.callee))) return;
        node.arguments.flatMap(arg => detailIn(context.sourceCode.visitorKeys, arg))
          .filter(member => member.property.name === 'stack' || !isNarrowed(context.sourceCode, member)).forEach(member =>
          context.report({ node: member, messageId: 'detail', data: { text: context.sourceCode.getText(member) } }));
      },
    };
  },
};
