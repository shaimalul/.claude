/**
 * A request body is parsed with a schema before the handler uses it.
 * Express/Fastify: a route handler reads `req.body` with no validation
 * middleware on the route and no schema call (parse, safeParse, validate) in
 * the handler. NestJS: a whole-body `@Body()` parameter has no DTO class type
 * (missing, `any`, `object`, `Record`, or an inline type), so the
 * ValidationPipe has nothing to check. `unknown` passes: the compiler forces a check.
 */

const { calleeName, some } = require('../ast');
const { isRouteCall, routeFunctions, inController, decoratorName } = require('../backend-ast');

const VALIDATOR = /valid|schema|zod|celebrate|joi|yup|parse|sanitiz|\bbody\(|checkSchema/i;
const VALIDATE_CALL = /(?:^|\.)(?:\w*[Pp]arse\w*|\w*[Vv]alidat\w*|assert\w*|decode|plainTo(?:Instance|Class)|check)$/;
const LOOSE_TYPES = new Set(['TSAnyKeyword', 'TSObjectKeyword', 'TSTypeLiteral']);

const isBodyRead = (node, request) =>
  node.type === 'MemberExpression' && !node.computed && node.property.name === 'body' && node.object.type === 'Identifier' && node.object.name === request;

/** Whether a whole-body @Body() parameter has a type the ValidationPipe cannot check */
function isLooseBody(param) {
  const body = (param.decorators || []).find(decorator => decoratorName(decorator) === 'Body');
  if (!body || body.expression.arguments?.length) return false;
  const type = param.typeAnnotation?.typeAnnotation;
  if (!type) return true;
  return LOOSE_TYPES.has(type.type) || (type.type === 'TSTypeReference' && type.typeName.name === 'Record');
}

module.exports = {
  meta: {
    type: 'problem',
    scope: 'code',
    offInTests: true,
    docs: { description: 'Validate the request body with a schema before use' },
    messages: {
      express: '{{request}}.body is used with no schema check. Parse it at the boundary: a validate(schema) middleware on the route, or schema.parse({{request}}.body) (zod) first in the handler.',
      nest: '@Body() has no DTO class type, so the ValidationPipe checks nothing. Type it with a DTO class (class-validator decorators), or pass a pipe: @Body(new ZodValidationPipe(schema)).',
    },
    schema: [],
  },
  create(context) {
    const source = context.sourceCode;
    const checkRoute = node => {
      const functions = routeFunctions(node);
      const handler = functions[functions.length - 1];
      const request = handler.params[0]?.name;
      const middleware = node.arguments.slice(1).filter(arg => arg !== handler);
      if (!request || middleware.some(arg => VALIDATOR.test(source.getText(arg)))) return;
      if (some(context, handler.body, child => child.type === 'CallExpression' && VALIDATE_CALL.test(calleeName(child.callee)))) return;
      // `some` stops at the first match, so only the first raw read is reported
      some(context, handler.body, child => {
        if (!isBodyRead(child, request)) return false;
        context.report({ node: child, messageId: 'express', data: { request } });
        return true;
      });
    };
    return {
      CallExpression(node) {
        if (isRouteCall(node)) checkRoute(node);
      },
      'MethodDefinition > FunctionExpression'(node) {
        if (!inController(node)) return;
        node.params.filter(isLooseBody).forEach(param => context.report({ node: param, messageId: 'nest' }));
      },
    };
  },
};
