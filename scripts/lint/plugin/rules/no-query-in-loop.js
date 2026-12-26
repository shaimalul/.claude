/**
 * No N+1 queries: a read from a database client or repository is not awaited
 * once per item of a collection. Checked for an awaited read (find*, get,
 * count*, query, select*, load*, exists*) inside a for / for-of / for-in body
 * or a `.map` / `.forEach` / `.flatMap` callback. A while loop that pages with
 * a cursor is a batch, not N+1, and passes; so do a loop over chunks or pages
 * and writes (`query('UPDATE ...')`).
 */

const { isFunction } = require('../ast');
const { dataRoot } = require('../backend-ast');

const READ = /^(?:find\w*|get|getOne|getMany|getRawOne|getRawMany|count\w*|query|select\w*|load\w*|exists?\w*|aggregate)$/;
// A loop over chunks or pages makes one batched read per chunk
const BATCHED = /chunk|batch|page/i;
const WRITE_SQL = /^\s*(?:insert|update|delete|merge|with\b[\s\S]*\b(?:insert|update|delete)\b)/i;
const LOOPS = new Set(['ForStatement', 'ForOfStatement', 'ForInStatement']);
const ITERATORS = new Set(['map', 'forEach', 'flatMap']);

function sqlText(node) {
  if (node?.type === 'Literal') return String(node.value);
  return node?.type === 'TemplateLiteral' ? node.quasis.map(quasi => quasi.value.cooked).join('?') : '';
}
const isRead = call => call.callee.type === 'MemberExpression' && READ.test(call.callee.property.name ?? '')
  && dataRoot(call.callee) !== null && !WRITE_SQL.test(sqlText(call.arguments[0]));
const isIteratorCallback = fn => fn.parent.type === 'CallExpression' && fn.parent.arguments.includes(fn)
  && fn.parent.callee.type === 'MemberExpression' && ITERATORS.has(fn.parent.callee.property.name);

/** Whether a node runs once per item: inside a loop body or an iterator callback, within its own function */
function runsPerItem(node, source) {
  for (let child = node, current = node.parent; current; child = current, current = current.parent) {
    if (LOOPS.has(current.type) && current.body === child) return !BATCHED.test(source.text.slice(current.range[0], current.body.range[0]));
    if (isFunction(current)) return isIteratorCallback(current);
  }
  return false;
}

module.exports = {
  meta: {
    type: 'problem',
    scope: 'code',
    offInTests: true,
    docs: { description: 'No database reads once per item of a collection (N+1)' },
    messages: { loop: 'A query per item (N+1). Load them in one query: a relation or join (relations, include, leftJoinAndSelect), or a batch read (In(ids), where: { id: { in: ids } }, mget).' },
    schema: [],
  },
  create(context) {
    return {
      AwaitExpression(node) {
        const call = node.argument?.type === 'CallExpression' ? node.argument : null;
        if (call && isRead(call) && runsPerItem(node, context.sourceCode)) context.report({ node, messageId: 'loop' });
      },
    };
  },
};
