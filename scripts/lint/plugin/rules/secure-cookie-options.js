/**
 * A cookie states `httpOnly`, `secure`, and `sameSite`, so leaving one out is
 * a choice someone made, not a default nobody saw. Checked for
 * `res.cookie(name, value, options)` (Express), `reply.setCookie` (Fastify),
 * and `ctx.cookies.set` (Koa). An options variable passes: it is checked where it is built.
 */

const { calleeName } = require('../ast');

const COOKIE_CALL = /^(?:res|resp|response|reply|ctx\.cookies)\.(?:cookie|setCookie|set)$/;
const REQUIRED = ['httpOnly', 'secure', 'sameSite'];

module.exports = {
  meta: {
    type: 'problem',
    scope: 'code',
    offInTests: true,
    docs: { description: 'Cookies set httpOnly, secure, and sameSite explicitly' },
    messages: { missing: 'Cookie options miss {{keys}}. Set { httpOnly: true, secure: true, sameSite: \'lax\' } (httpOnly: false only for a cookie client JS must read), ideally from one shared cookie options constant.' },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        const name = calleeName(node.callee);
        if (!COOKIE_CALL.test(name) || (name.endsWith('.set') && !name.startsWith('ctx.cookies'))) return;
        const options = node.arguments[2];
        if (options && options.type !== 'ObjectExpression') return;
        const present = new Set((options?.properties ?? []).map(property => (property.type === 'SpreadElement' ? '...' : property.key?.name)));
        if (present.has('...')) return;
        const keys = REQUIRED.filter(key => !present.has(key));
        if (keys.length) context.report({ node, messageId: 'missing', data: { keys: keys.join(', ') } });
      },
    };
  },
};
