/**
 * A module-level constant holding a fixed primitive value is named in
 * UPPER_SNAKE_CASE, so a reader sees it is configuration, not state.
 */

const PRIMITIVE = node =>
  (node?.type === 'Literal' && ['number', 'string', 'boolean'].includes(typeof node.value)) ||
  (node?.type === 'TemplateLiteral' && node.expressions.length === 0) ||
  (node?.type === 'UnaryExpression' && node.operator === '-' && typeof node.argument.value === 'number');

const { UPPER_SNAKE } = require('../ast');

// Exports whose names a framework requires (Next.js route segment config, Astro, SvelteKit)
const FRAMEWORK_EXPORTS = new Set(['dynamic', 'dynamicParams', 'revalidate', 'fetchCache', 'runtime', 'preferredRegion', 'maxDuration', 'experimental_ppr', 'prerender', 'ssr', 'csr', 'trailingSlash', 'partial']);

module.exports = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Module-level primitive constants use UPPER_SNAKE_CASE' },
    messages: { name: "Constant '{{name}}' holds a fixed value. Name it in UPPER_SNAKE_CASE ({{suggested}})." },
    schema: [],
  },
  create(context) {
    const check = (declaration, exported) => {
      if (declaration?.type !== 'VariableDeclaration' || declaration.kind !== 'const') return;
      declaration.declarations
        .filter(item => item.id.type === 'Identifier' && PRIMITIVE(item.init) && !UPPER_SNAKE.test(item.id.name) && !(exported && FRAMEWORK_EXPORTS.has(item.id.name)))
        .forEach(item => {
          const suggested = item.id.name.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toUpperCase();
          context.report({ node: item.id, messageId: 'name', data: { name: item.id.name, suggested } });
        });
    };
    return {
      Program(node) {
        node.body.forEach(statement => (statement.type === 'ExportNamedDeclaration' ? check(statement.declaration, true) : check(statement, false)));
      },
    };
  },
};
