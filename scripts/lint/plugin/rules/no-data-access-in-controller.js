/**
 * A route handler or a NestJS controller never reaches the database:
 * Controller -> Service -> Repository. Checked for a database client or
 * repository called inside an Express/Fastify route handler, and for a
 * repository or ORM client injected into a @Controller class. Imports of a
 * repository into a controller file are `layer-boundaries`.
 */

const { walk } = require('../ast');
const { isRouteCall, routeFunctions, hasDecorator, decoratorName, typeNameOf, dataRoot } = require('../backend-ast');

const DATA_TYPE = /^(?:Repository|MongoRepository|TreeRepository|EntityManager|DataSource|PrismaService|PrismaClient|Knex|Pool|Model)$|Repository$/;
const INJECT = /^Inject(?:Repository|Model|Knex|DataSource|EntityManager|Connection)$/;

const paramDecorators = param => [...(param.decorators || []), ...(param.parameter?.decorators || [])];
const injectsData = param => DATA_TYPE.test(typeNameOf(param)) || paramDecorators(param).some(decorator => INJECT.test(decoratorName(decorator)));

module.exports = {
  meta: {
    type: 'suggestion',
    scope: 'code',
    offInTests: true,
    docs: { description: 'Route handlers and controllers call services, never the database' },
    messages: {
      route: "A route handler calls '{{name}}' directly. Controller -> Service -> Repository: move the query into a repository method and call it from a service.",
      injected: "A controller injects '{{name}}'. Controller -> Service -> Repository: inject a service, and let the service use the repository.",
    },
    schema: [],
  },
  create(context) {
    const reportCalls = handler => walk(context, handler.body, node => {
      if (node.type !== 'CallExpression') return;
      const name = dataRoot(node.callee);
      if (name) context.report({ node, messageId: 'route', data: { name } });
    });
    return {
      CallExpression(node) {
        if (isRouteCall(node)) routeFunctions(node).forEach(reportCalls);
      },
      'ClassDeclaration > ClassBody > MethodDefinition[kind="constructor"]'(node) {
        if (!hasDecorator(node.parent.parent, 'Controller')) return;
        node.value.params.filter(injectsData).forEach(param => {
          const target = param.parameter ?? param;
          context.report({ node: param, messageId: 'injected', data: { name: typeNameOf(param) || target.name } });
        });
      },
    };
  },
};
