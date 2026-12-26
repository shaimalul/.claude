/**
 * HTML from a value goes through a sanitizer before it reaches the DOM.
 * Checked for `el.innerHTML = x`, `el.outerHTML = x`,
 * `el.insertAdjacentHTML(pos, x)`, `document.write(x)`, and
 * `dangerouslySetInnerHTML={{ __html: x }}` where `x` is built from anything
 * but fixed strings and sanitize calls (`DOMPurify.sanitize`, `escapeHtml`).
 * An inert document (`createHTMLDocument`, `DOMParser`) runs nothing and passes.
 */

const { calleeName, rootName, findVariable } = require('../ast');

const SANITIZER = /sanitiz|purify|escape/i;

/** Whether HTML is built only from fixed strings and sanitize calls */
function isSafe(node) {
  if (!node || node.type === 'Literal') return true;
  if (node.type === 'TemplateLiteral') return node.expressions.every(isSafe);
  if (node.type === 'BinaryExpression') return node.operator === '+' && isSafe(node.left) && isSafe(node.right);
  if (node.type === 'ConditionalExpression') return isSafe(node.consequent) && isSafe(node.alternate);
  return node.type === 'CallExpression' && SANITIZER.test(calleeName(node.callee));
}

const INERT = /createHTMLDocument|DOMParser|parseFromString/;

/** Whether the target element lives in a document built to parse, not to render */
function isInert(context, target) {
  const variable = findVariable(context.sourceCode.getScope(target), rootName(target));
  const init = variable?.defs[0]?.node.init;
  return Boolean(init) && INERT.test(context.sourceCode.getText(init));
}

module.exports = {
  meta: {
    type: 'problem',
    scope: 'code',
    offInTests: true,
    docs: { description: 'Sanitize HTML before inserting it into the DOM' },
    messages: { html: 'HTML from a value reaches the DOM unsanitized (XSS). Set textContent or render it as text, or pass it through DOMPurify.sanitize() first.' },
    schema: [],
  },
  create(context) {
    const check = node => {
      if (!isSafe(node)) context.report({ node, messageId: 'html' });
    };
    return {
      AssignmentExpression(node) {
        const { left } = node;
        if (left.type !== 'MemberExpression' || !['innerHTML', 'outerHTML'].includes(left.property.name)) return;
        if (!isInert(context, left.object)) check(node.right);
      },
      CallExpression(node) {
        const name = calleeName(node.callee);
        if (/(?:^|\.)insertAdjacentHTML$/.test(name)) check(node.arguments[1]);
        if (/^document\.write(?:ln)?$/.test(name)) check(node.arguments[0]);
      },
      'JSXAttribute[name.name="dangerouslySetInnerHTML"] > JSXExpressionContainer > ObjectExpression > Property[key.name="__html"]'(node) {
        check(node.value);
      },
    };
  },
};
