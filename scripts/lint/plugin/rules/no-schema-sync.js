/**
 * The schema changes through reviewed migrations, never through the ORM
 * syncing it from the entities at startup. Checked for `synchronize: true` in
 * a TypeORM data source config (an object with `type`, `entities`, `url`, or
 * `database`) and for Sequelize `sync({ alter: true })` / `sync({ force: true })`.
 */

const { calleeName } = require('../ast');

const DATA_SOURCE_KEYS = new Set(['type', 'entities', 'url', 'database', 'host', 'migrations']);
const isTrue = node => node?.type === 'Literal' && node.value === true;
const keyOf = property => property.key?.name ?? property.key?.value;

module.exports = {
  meta: {
    type: 'problem',
    scope: 'code',
    offInTests: true,
    docs: { description: 'No ORM schema sync; use migrations' },
    messages: { sync: 'Schema sync at startup can drop columns and data, and leaves no reviewed history. Set synchronize: false and change the schema with a generated migration (typeorm migration:generate, prisma migrate dev).' },
    schema: [],
  },
  create(context) {
    return {
      ObjectExpression(node) {
        const keys = node.properties.map(keyOf);
        if (!keys.some(key => DATA_SOURCE_KEYS.has(key))) return;
        node.properties.filter(property => keyOf(property) === 'synchronize' && isTrue(property.value))
          .forEach(property => context.report({ node: property, messageId: 'sync' }));
      },
      CallExpression(node) {
        if (!/(?:^|\.)sync$/.test(calleeName(node.callee)) || !/sequelize/i.test(calleeName(node.callee))) return;
        const options = node.arguments[0];
        const isDestructive = options?.type === 'ObjectExpression' && options.properties.some(property => ['alter', 'force'].includes(keyOf(property)) && isTrue(property.value));
        if (isDestructive) context.report({ node, messageId: 'sync' });
      },
    };
  },
};
