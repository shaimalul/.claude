/**
 * Passwords are hashed with a slow, salted algorithm. Checked for a fast
 * digest of a password (`createHash('sha256').update(password)`) and for
 * bcrypt with fewer than 10 rounds as a number literal.
 */

const { calleeName } = require('../ast');

const PASSWORD = /pass(?:word|wd)?\b|pwd/i;
const BCRYPT = /^(?:bcrypt|bcryptjs)\.(?:hash|hashSync|genSalt|genSaltSync)$/;
const MIN_ROUNDS = 10;

module.exports = {
  meta: {
    type: 'problem',
    scope: 'code',
    offInTests: true,
    docs: { description: 'Hash passwords with bcrypt or argon2 at a safe cost' },
    messages: {
      fast: 'A fast digest of a password can be brute-forced. Use argon2.hash or bcrypt.hash(password, 12).',
      rounds: 'bcrypt cost {{value}} is too low. Use at least 10 (12 is the usual default), from a named constant.',
    },
    schema: [],
  },
  create(context) {
    const source = context.sourceCode;
    return {
      CallExpression(node) {
        const { callee } = node;
        const name = calleeName(callee);
        const isDigestUpdate = callee.type === 'MemberExpression' && callee.property.name === 'update' && /(?:^|\.)createHash$/.test(calleeName(callee.object));
        if (isDigestUpdate && node.arguments[0] && PASSWORD.test(source.getText(node.arguments[0]))) context.report({ node, messageId: 'fast' });
        if (!BCRYPT.test(name)) return;
        const rounds = node.arguments.find(arg => arg.type === 'Literal' && typeof arg.value === 'number');
        if (rounds && rounds.value < MIN_ROUNDS) context.report({ node: rounds, messageId: 'rounds', data: { value: rounds.value } });
      },
    };
  },
};
