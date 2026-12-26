/**
 * Navigation uses anchor elements (<a>, <Link>), so it can be opened in a new
 * tab, copied, and reached by assistive tech. A click handler that navigates
 * on any other element breaks all three.
 */

const { calleeName, staticString } = require('../ast');

const ANCHORS = new Set(['a', 'Link', 'NavLink']);
const NAVIGATES = /^(?:navigate|router\.(?:push|replace)|history\.(?:push|replace)|window\.location\.assign|location\.assign)$/;

/** The handler only navigates to a fixed path: `() => navigate('/x')` or `() => { router.push(`/x/${id}`); }` */
function isPlainLink(handler) {
  if (handler.type !== 'ArrowFunctionExpression' && handler.type !== 'FunctionExpression') return false;
  const body = handler.body.type === 'BlockStatement' ? handler.body.body : [{ type: 'ExpressionStatement', expression: handler.body }];
  const call = body.length === 1 && body[0].type === 'ExpressionStatement' && body[0].expression;
  if (call?.type !== 'CallExpression' || !NAVIGATES.test(calleeName(call.callee))) return false;
  const [target] = call.arguments;
  return staticString(target) !== null || target?.type === 'TemplateLiteral';
}

module.exports = {
  meta: {
    type: 'problem',
    docs: { description: 'Navigation goes through <a> or <Link>, never onClick on another element' },
    messages: { navigation: 'onClick navigates on <{{element}}>. Use <Link> or <a href> so it opens in a new tab, can be copied, and is announced as a link.' },
    schema: [],
  },
  create(context) {
    return {
      JSXAttribute(node) {
        if (node.name.name !== 'onClick' || !node.value?.expression) return;
        const element = node.parent.name.name || '';
        if (ANCHORS.has(element)) return;
        if (isPlainLink(node.value.expression)) context.report({ node, messageId: 'navigation', data: { element } });
      },
    };
  },
};
