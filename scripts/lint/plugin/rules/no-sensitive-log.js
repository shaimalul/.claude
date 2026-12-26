/**
 * Logs never carry secrets. Checked in the arguments of logger and console
 * calls: a value named like a secret (`password`, `token`, `apiKey`,
 * `authorization`, `cookie`), or a whole `req.headers`. A value derived from
 * one (`token.length`, `Boolean(token)`) passes.
 */

const { isFunction } = require('../ast');

const LEVELS = new Set(['log', 'info', 'warn', 'error', 'debug', 'trace', 'fatal', 'verbose']);
const LOGGER = /^(?:console|logger|log|\w*Logger)$/;
const SENSITIVE = /^(?:password|passwd|pwd|secret|clientSecret|apiKey|api_key|accessToken|refreshToken|idToken|token|jwt|authorization|cookie|cookies|privateKey|credentials)$/i;
const REQUEST = /^(?:req|request)$/;

function isLoggerCall(callee) {
  if (callee.type !== 'MemberExpression' || callee.computed || !LEVELS.has(callee.property.name)) return false;
  const { object } = callee;
  return (object.type === 'Identifier' && LOGGER.test(object.name)) || (object.type === 'MemberExpression' && LOGGER.test(object.property.name ?? ''));
}

/** The sensitive values logged as-is: a bare name, a property value, a member that ends in a secret, or req.headers */
function sensitiveIn(keys, node) {
  if (!node || typeof node.type !== 'string' || isFunction(node) || node.type === 'CallExpression') return [];
  if (node.type === 'Identifier') return SENSITIVE.test(node.name) ? [node] : [];
  if (node.type === 'MemberExpression') {
    const name = node.property.name ?? '';
    const isHeaders = name === 'headers' && node.object.type === 'Identifier' && REQUEST.test(node.object.name);
    return SENSITIVE.test(name) || isHeaders ? [node] : [];
  }
  if (node.type === 'Property') return sensitiveIn(keys, node.value);
  return (keys[node.type] || []).flatMap(key => [node[key]].flat()).flatMap(child => sensitiveIn(keys, child));
}

module.exports = {
  meta: {
    type: 'problem',
    scope: 'code',
    offInTests: true,
    docs: { description: 'No secrets or request headers in logs' },
    messages: { sensitive: '{{text}} goes into a log. Log only ids and metadata (userId, hasToken, tokenLength); never secrets, tokens, or whole headers.' },
    schema: [],
  },
  create(context) {
    const keys = context.sourceCode.visitorKeys;
    return {
      CallExpression(node) {
        if (!isLoggerCall(node.callee)) return;
        node.arguments.flatMap(arg => sensitiveIn(keys, arg)).forEach(value =>
          context.report({ node: value, messageId: 'sensitive', data: { text: context.sourceCode.getText(value) } }));
      },
    };
  },
};
