/**
 * jsonwebtoken calls state their safety options. `jwt.verify` pins
 * `algorithms`, so a token cannot pick its own (`none`, or HS256 signed with a
 * public key). `jwt.sign` sets `expiresIn` (or an `exp` claim), so a stolen
 * token stops working. An options variable passes: it is checked where it is built.
 */

const { calleeName } = require('../ast');

const JWT_CALL = /^(?:jwt|jsonwebtoken|JWT)\.(sign|verify)$/;
const OPTION_INDEX = 2;
const hasKey = (object, key) => object.properties.some(property => property.type === 'SpreadElement' || property.key?.name === key);

/** The missing option's message id, or null */
function missing(kind, args) {
  const options = args[OPTION_INDEX];
  const isObject = options?.type === 'ObjectExpression';
  if (options && !isObject) return null;
  if (kind === 'verify') return isObject && hasKey(options, 'algorithms') ? null : 'algorithms';
  const payload = args[0];
  if (payload?.type === 'ObjectExpression' && hasKey(payload, 'exp')) return null;
  return isObject && hasKey(options, 'expiresIn') ? null : 'expiry';
}

module.exports = {
  meta: {
    type: 'problem',
    scope: 'code',
    offInTests: true,
    docs: { description: 'jwt.verify pins algorithms; jwt.sign sets an expiry' },
    messages: {
      algorithms: "jwt.verify with no `algorithms` lets the token choose its algorithm. Pass { algorithms: ['RS256'] } (the one you sign with).",
      expiry: "jwt.sign with no expiry makes a token that never dies. Pass { expiresIn: '15m' } (short for access tokens, longer only for refresh tokens).",
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        const match = JWT_CALL.exec(calleeName(node.callee));
        const messageId = match && missing(match[1], node.arguments);
        if (messageId) context.report({ node, messageId });
      },
    };
  },
};
