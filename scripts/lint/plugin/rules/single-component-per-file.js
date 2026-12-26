/**
 * One exported component per file: a file named after its component is where
 * a reader looks for it. Private helpers in the same file stay allowed.
 */

const { some, isJsx, isFunction, isComponentFile } = require('../ast');

/** Exported PascalCase functions that render JSX */
function exportedComponents(context, program) {
  return program.body.filter(statement => statement.type === 'ExportNamedDeclaration' && statement.declaration).flatMap(({ declaration }) => {
    if (declaration.type === 'FunctionDeclaration') return [{ name: declaration.id?.name, fn: declaration }];
    if (declaration.type !== 'VariableDeclaration') return [];
    return declaration.declarations.filter(item => isFunction(item.init)).map(item => ({ name: item.id.name, fn: item.init }));
  }).filter(({ name, fn }) => /^[A-Z]/.test(name || '') && some(context, fn.body, isJsx));
}

module.exports = {
  meta: {
    type: 'suggestion',
    docs: { description: 'One exported component per file' },
    messages: { many: 'This file exports {{count}} components ({{names}}). Move each into its own file.' },
    schema: [],
  },
  create(context) {
    if (!isComponentFile(context.filename)) return {};
    return {
      Program(node) {
        const components = exportedComponents(context, node);
        const [first, ...rest] = components;
        const isFamily = rest.every(item => item.name.startsWith(first?.name));
        if (components.length > 1 && !isFamily) context.report({ node, messageId: 'many', data: { count: components.length, names: components.map(item => item.name).join(', ') } });
      },
    };
  },
};
