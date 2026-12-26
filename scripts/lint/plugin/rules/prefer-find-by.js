/**
 * waitFor around a single presence check is findBy* written the long way, and
 * waitFor around a findBy* waits twice. Use the findBy* query alone.
 */

const { calleeName, isFunction, some } = require('../ast');
const { queryOf, expectCallOf, matcherChain, subjectOf } = require('../test-ast');

const PRESENCE = new Set(['toBeInTheDocument', 'toBeTruthy', 'toBeDefined']);

/** The statements or the expression a callback runs */
const bodyOf = fn => (fn.body.type === 'BlockStatement' ? fn.body.body.map(statement => statement.expression ?? statement) : [fn.body]);

/** The getBy* query a lone presence check runs: `getByText(...)` or `expect(getByText(...)).toBeInTheDocument()` */
function presenceQuery(expression) {
  const node = expression?.type === 'AwaitExpression' ? expression.argument : expression;
  if (queryOf(node)?.kind === 'get') return queryOf(node);
  const expectCall = node?.type === 'CallExpression' && expectCallOf(node.callee);
  if (!expectCall) return null;
  const chain = matcherChain(expectCall);
  const query = queryOf(subjectOf(expectCall));
  return query?.kind === 'get' && !chain.includes('not') && PRESENCE.has(chain.at(-1)) ? query : null;
}

const hasFindQuery = (context, node) => some(context, node, child => queryOf(child)?.kind === 'find');

module.exports = {
  meta: {
    type: 'suggestion',
    scope: 'test',
    docs: { description: 'Wait for an element with findBy*, not waitFor' },
    messages: {
      findBy: 'waitFor around one getBy{{by}} is findBy{{by}} the long way. Use `expect(await screen.findBy{{by}}(...)).toBeInTheDocument()`.',
      nested: 'findBy* already waits; waitFor around it waits twice. Await the findBy* query alone.',
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (!/^(?:\w+\.)?waitFor$/.test(calleeName(node.callee))) return;
        const callback = node.arguments[0];
        if (!isFunction(callback)) return;
        if (hasFindQuery(context, callback.body)) {
          context.report({ node, messageId: 'nested' });
          return;
        }
        const statements = bodyOf(callback);
        const query = statements.length === 1 && presenceQuery(statements[0]);
        if (query && !query.all) context.report({ node, messageId: 'findBy', data: { by: query.by } });
      },
    };
  },
};
