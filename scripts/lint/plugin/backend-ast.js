/**
 * Shared helpers for the backend rules: route registrations (Express, Koa
 * router, Fastify shorthand), the handler functions they take, and NestJS
 * decorators.
 */

const { calleeName, isFunction } = require('./ast');

const ROUTE_METHODS = new Set(['get', 'post', 'put', 'patch', 'delete', 'del', 'all', 'head', 'options']);
const ROUTER_ROOT = /^(?:app|api|server|router|routes?|fastify|instance|\w*[Rr]outer|\w*App)$/;
// The object a data-access call starts from: a database client, an ORM, or a repository
const DATA_ROOT = /^(?:db|pool|prisma|knex|sequelize|mongoose|dataSource|entityManager|redis)$|^repo(?:sitory)?$|Repo(?:sitory)?$/;
const ROUTE_PATH = node => (node.type === 'Literal' && typeof node.value === 'string') || node.type === 'TemplateLiteral';

/** Whether a call registers a route: `app.get('/x', handler)`, `router.route('/x').post(handler)` */
function isRouteCall(node) {
  const { callee } = node;
  if (node.type !== 'CallExpression' || callee.type !== 'MemberExpression' || callee.computed) return false;
  if (!ROUTE_METHODS.has(callee.property.name) || !node.arguments.some(isFunction)) return false;
  const [root, ...rest] = calleeName(callee).split('.');
  if (!ROUTER_ROOT.test(root)) return false;
  return ROUTE_PATH(node.arguments[0]) || rest.includes('route');
}

/** The function arguments of a route call, the last one being the handler */
const routeFunctions = node => node.arguments.filter(isFunction);

/** The data client or repository a call starts from, past `this`: `prisma` for `this.prisma.user.findMany()`; null for any other call */
function dataRoot(callee) {
  let node = callee;
  while (node.type === 'MemberExpression' && node.object.type !== 'ThisExpression') node = node.object;
  const root = node.type === 'MemberExpression' ? node.property.name : calleeName(node);
  return DATA_ROOT.test(root ?? '') ? root : null;
}

const decoratorName = decorator => calleeName(decorator.expression);
const hasDecorator = (node, name) => (node.decorators || []).some(decorator => decoratorName(decorator) === name);

/** Whether a node sits inside a class decorated with @Controller() */
function inController(node) {
  for (let current = node.parent; current; current = current.parent) {
    if (current.type === 'ClassDeclaration' || current.type === 'ClassExpression') return hasDecorator(current, 'Controller');
  }
  return false;
}

/** The type name of a parameter's annotation: `Repository` for `repo: Repository<User>` */
function typeNameOf(param) {
  const target = param.type === 'TSParameterProperty' ? param.parameter : param;
  const annotation = target.typeAnnotation?.typeAnnotation;
  if (annotation?.type !== 'TSTypeReference') return '';
  return annotation.typeName.type === 'Identifier' ? annotation.typeName.name : annotation.typeName.right?.name ?? '';
}

module.exports = { ROUTE_METHODS, ROUTER_ROOT, isRouteCall, dataRoot, routeFunctions, decoratorName, hasDecorator, inController, typeNameOf };
