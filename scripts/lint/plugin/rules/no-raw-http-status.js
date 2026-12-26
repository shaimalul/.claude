/**
 * HTTP status codes are named constants, never bare numbers: `res.status(404)`,
 * `res.statusCode = 201`, `status === 500`, `@HttpCode(201)`. A status-named constant
 * (`NOT_FOUND = 404`, `{ NOT_FOUND: 404 }`) lives only in the one status module,
 * which the config exempts, so a project keeps one source and adds no package for it.
 */

const { calleeName } = require('../ast');

const STATUS_METHODS = new Set(['status', 'sendStatus']);
const STATUS_PROPERTIES = new Set(['status', 'statusCode']);
const HTTP_ERRORS = /(?:^|\.)(?:HttpException|HttpError|createError|createHttpError)$/;
// NestJS decorators whose first argument is a status: @HttpCode(201)
const STATUS_DECORATORS = new Set(['HttpCode']);
// Calls whose options object takes `{ status }`: the Fetch Response and Next.js responses
const RESPONSES = /^(?:Response|NextResponse)(?:\.(?:json|redirect|rewrite|next))?$/;
const STATUS_NAMES = /^(?:HTTP_)?(?:OK|CREATED|ACCEPTED|NO_CONTENT|MOVED_PERMANENTLY|FOUND|NOT_MODIFIED|BAD_REQUEST|UNAUTHORIZED|FORBIDDEN|NOT_FOUND|METHOD_NOT_ALLOWED|CONFLICT|GONE|PAYLOAD_TOO_LARGE|UNPROCESSABLE_(?:ENTITY|CONTENT)|TOO_MANY_REQUESTS|INTERNAL_SERVER_ERROR|NOT_IMPLEMENTED|BAD_GATEWAY|SERVICE_UNAVAILABLE|GATEWAY_TIMEOUT)$/;

const isStatusNumber = node => node?.type === 'Literal' && Number.isInteger(node.value) && node.value >= 100 && node.value <= 599;
const isStatusMember = node =>
  node?.type === 'MemberExpression' && !node.computed && STATUS_PROPERTIES.has(node.property.name);
const keyName = node => node?.name ?? node?.value;

/** `NOT_FOUND = 404` and `{ NOT_FOUND: 404 }`: a homemade status table outside the status module */
const namedConstantVisitors = report => ({
  Property(node) {
    if (STATUS_NAMES.test(keyName(node.key) ?? '') && isStatusNumber(node.value)) report(node.value);
  },
  VariableDeclarator(node) {
    if (STATUS_NAMES.test(node.id?.name ?? '') && isStatusNumber(node.init)) report(node.init);
  },
});

module.exports = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Use named HTTP status constants, never raw numbers' },
    messages: {
      raw: "Raw HTTP status {{value}}. Use the project's status constants: the framework's enum (NestJS HttpStatus.X), StatusCodes.X when package.json already has http-status-codes, else the one status module (src/constants/httpStatus.ts; create it if missing). Never add a package just for this.",
    },
    schema: [],
  },
  create(context) {
    const report = node => context.report({ node, messageId: 'raw', data: { value: node.value } });
    const statusOptions = args => args.filter(arg => arg.type === 'ObjectExpression')
      .flatMap(arg => arg.properties.filter(property => property.key?.name === 'status' && isStatusNumber(property.value)).map(property => property.value));
    return {
      ...namedConstantVisitors(report),
      CallExpression(node) {
        const { callee } = node;
        const isStatusCall = callee.type === 'MemberExpression' && STATUS_METHODS.has(callee.property.name);
        if ((isStatusCall || STATUS_DECORATORS.has(calleeName(callee))) && isStatusNumber(node.arguments[0])) report(node.arguments[0]);
        if (HTTP_ERRORS.test(calleeName(callee))) node.arguments.filter(isStatusNumber).forEach(report);
        if (RESPONSES.test(calleeName(callee))) statusOptions(node.arguments).forEach(report);
      },
      NewExpression(node) {
        if (HTTP_ERRORS.test(calleeName(node.callee))) node.arguments.filter(isStatusNumber).forEach(report);
        if (RESPONSES.test(calleeName(node.callee))) statusOptions(node.arguments).forEach(report);
      },
      AssignmentExpression(node) {
        if (isStatusMember(node.left) && isStatusNumber(node.right)) report(node.right);
      },
      BinaryExpression(node) {
        if (!/^[!=]==?$/.test(node.operator)) return;
        if (isStatusMember(node.left) && isStatusNumber(node.right)) report(node.right);
        if (isStatusMember(node.right) && isStatusNumber(node.left)) report(node.left);
      },
    };
  },
};
