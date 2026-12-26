/**
 * A connection string never holds a literal password:
 * `postgres://admin:s3cret@host/db`. Checked in string literals and in the
 * fixed parts of template literals, so `postgres://${user}:${password}@host`
 * passes. The URL comes from the environment (process.env.DATABASE_URL).
 */

// scheme://user:password@ with a literal password
const CREDENTIAL_URL = /\b[a-z][a-z0-9+.-]*:\/\/[^\s/:@'"`$]+:[^\s/@'"`$]+@/i;

module.exports = {
  meta: {
    type: 'problem',
    scope: 'code',
    offInTests: true,
    docs: { description: 'No literal credentials in connection URLs' },
    messages: { credentials: 'A URL with a literal user and password. Read the whole URL from the environment (process.env.DATABASE_URL) through the config module, and fail fast when it is missing.' },
    schema: [],
  },
  create(context) {
    const check = (node, text) => {
      if (CREDENTIAL_URL.test(text)) context.report({ node, messageId: 'credentials' });
    };
    return {
      Literal(node) {
        if (typeof node.value === 'string') check(node, node.value);
      },
      TemplateElement(node) {
        check(node, node.value.cooked ?? '');
      },
    };
  },
};
