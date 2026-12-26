/**
 * CORS never pairs credentials with any origin. `origin: '*'` or
 * `origin: true` (reflect the caller) with `credentials: true` lets every
 * site make logged-in requests. Checked in `cors({...})`, `enableCors({...})`,
 * and `register(cors, {...})` options.
 */

const { calleeName } = require('../ast');

const CORS_CALL = /(?:^|\.)(?:cors|enableCors|register)$/;
const valueOf = (object, key) => object.properties.find(property => property.key?.name === key)?.value;
const isLiteral = (node, value) => node?.type === 'Literal' && node.value === value;

module.exports = {
  meta: {
    type: 'problem',
    scope: 'code',
    offInTests: true,
    docs: { description: 'No CORS credentials with a wildcard or reflected origin' },
    messages: { open: 'CORS sends credentials to any origin. List the allowed origins (origin: config.allowedOrigins) when credentials is true.' },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (!CORS_CALL.test(calleeName(node.callee))) return;
        node.arguments.filter(arg => arg.type === 'ObjectExpression').forEach(options => {
          const origin = valueOf(options, 'origin');
          const isAny = isLiteral(origin, '*') || isLiteral(origin, true);
          if (isAny && isLiteral(valueOf(options, 'credentials'), true)) context.report({ node: options, messageId: 'open' });
        });
      },
    };
  },
};
