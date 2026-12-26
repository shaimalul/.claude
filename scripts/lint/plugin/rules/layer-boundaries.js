/**
 * Layers are never skipped. Backend: Controller -> Service -> Repository, so a
 * controller or route never imports a repository or a database client.
 * Frontend: UI Components -> Hooks -> Services, so a component never imports a
 * service. Next.js app routes (server components) may call services directly.
 */

const path = require('path');

const CONTROLLER = /(?:^|\/)(?:controllers?|routes?|handlers)\/|\.(?:controller|routes?|handler)\.[cm]?[jt]s$/;
const DATA_ACCESS = /(?:^|\/)repositor(?:y|ies)(?:\/|\.|$)|\.repository$|^(?:@prisma\/client|typeorm|mongoose|knex|sequelize|drizzle-orm(?:\/.*)?|pg|mysql2(?:\/.*)?|mongodb|redis|ioredis)$/;
const SERVICE = /(?:^|\/)(?:services?|api)(?:\/|$)|\.service$/;
const LOCAL = /^(?:\.|@\/|~\/|src\/)/;
// Server-rendered route files (Next.js app and pages routers), which may call a service directly
const NEXT_ROUTE = /(?:^|\/)app\/(?:.*\/)?(?:page|layout|template|default|route|loading|error|not-found)\.[jt]sx?$|(?:^|\/)pages\//;

function layerOf(filename) {
  const file = filename.replace(/\\/g, '/');
  if (CONTROLLER.test(file) && !/\.[jt]sx$/.test(file)) return 'controller';
  const isComponent = /\.[jt]sx$/.test(file) && !/^use[A-Z]/.test(path.basename(file)) && !NEXT_ROUTE.test(file);
  return isComponent ? 'component' : null;
}

module.exports = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Never skip a layer: controllers call services, components call hooks' },
    messages: {
      controller: "A controller imports '{{source}}' directly. Controller -> Service -> Repository: call a service, and let the service use the repository.",
      component: "A component imports the service '{{source}}'. UI -> Hooks -> Services: read it through a hook (React Query) that calls the service.",
    },
    schema: [],
  },
  create(context) {
    const layer = layerOf(context.filename);
    if (!layer) return {};
    return {
      ImportDeclaration(node) {
        const source = node.source.value;
        if (node.importKind === 'type') return;
        // Hooks from a service module (RTK Query's useXQuery) are the hooks layer
        const importsOnlyHooks = node.specifiers.length > 0 && node.specifiers.every(item => item.type === 'ImportSpecifier' && /^use[A-Z]/.test(item.imported.name));
        if (layer === 'controller' && DATA_ACCESS.test(source)) context.report({ node, messageId: 'controller', data: { source } });
        if (layer === 'component' && LOCAL.test(source) && SERVICE.test(source) && !importsOnlyHooks) context.report({ node, messageId: 'component', data: { source } });
      },
    };
  },
};
