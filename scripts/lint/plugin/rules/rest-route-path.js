/**
 * A REST path names resources; the HTTP method is the verb. Checked for a
 * static path segment that starts with a CRUD verb (`/getUsers`,
 * `/users/create`, `delete-order`) in Express/Fastify route calls and NestJS
 * route decorators. Action segments that are not CRUD (`/orders/:id/cancel`) pass.
 */

const { staticString } = require('../ast');
const { ROUTE_METHODS, ROUTER_ROOT, decoratorName } = require('../backend-ast');

const VERBS = 'get|fetch|retrieve|list|create|add|insert|update|modify|set|save|delete|remove';
const VERB_PREFIX = new RegExp(`^(?:${VERBS})[A-Z_-]`);
const BARE_VERB = new RegExp(`^(?:${VERBS})$`);
const NEST_ROUTES = new Set(['Controller', 'Get', 'Post', 'Put', 'Patch', 'Delete', 'All']);

/** The first verb segment of a path, given the route's HTTP method ('' when unknown) */
function verbSegment(path, method) {
  const segments = path.split('/').filter(Boolean);
  const last = segments[segments.length - 1];
  const bareVerbLast = method && method !== 'get' && BARE_VERB.test(last ?? '');
  return segments.find(segment => VERB_PREFIX.test(segment)) ?? (bareVerbLast ? last : undefined);
}

function routePath(node) {
  const { callee } = node;
  if (callee.type !== 'MemberExpression' || callee.computed || !ROUTE_METHODS.has(callee.property.name)) return null;
  let root = callee.object;
  while (root.type === 'MemberExpression' || root.type === 'CallExpression') root = root.type === 'CallExpression' ? root.callee : root.object;
  if (root.type !== 'Identifier' || !ROUTER_ROOT.test(root.name) || node.arguments.length < 2) return null;
  const path = staticString(node.arguments[0]);
  return path?.startsWith('/') ? path : null;
}

module.exports = {
  meta: {
    type: 'suggestion',
    scope: 'code',
    offInTests: true,
    docs: { description: 'REST paths name resources, not CRUD verbs' },
    messages: { verb: "Path segment '{{segment}}' is a verb. The HTTP method is the verb: GET /users, POST /users, PATCH /users/:id, DELETE /users/:id. Keep verbs for actions CRUD does not cover (POST /orders/:id/cancel)." },
    schema: [],
  },
  create(context) {
    const check = (node, path, method) => {
      const segment = path === null ? undefined : verbSegment(path, method);
      if (segment) context.report({ node, messageId: 'verb', data: { segment } });
    };
    return {
      CallExpression(node) {
        check(node.arguments[0], routePath(node), node.callee.property?.name);
      },
      Decorator(node) {
        const name = decoratorName(node);
        if (node.expression.type !== 'CallExpression' || !NEST_ROUTES.has(name)) return;
        check(node, staticString(node.expression.arguments[0]), name === 'Controller' ? '' : name.toLowerCase());
      },
    };
  },
};
