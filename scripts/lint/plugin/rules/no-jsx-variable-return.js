/**
 * Returning a variable that only holds JSX hides the render output behind a
 * name: write the JSX in the return. A variable used in more than one place
 * or picked by a condition stays allowed.
 */

const { isJsx } = require('../ast');
const { isComponent } = require('../react-ast');

module.exports = {
  meta: {
    type: 'suggestion',
    scope: 'code',
    offInTests: true,
    docs: { description: 'Return JSX directly, not a variable that only holds it' },
    messages: { variable: "'{{name}}' only holds the JSX this component returns. Write the JSX in the return statement." },
    schema: [],
  },
  create(context) {
    return {
      ReturnStatement(node) {
        const { argument } = node;
        if (argument?.type !== 'Identifier') return;
        const component = context.sourceCode.getAncestors(node).reverse().find(ancestor => /Function/.test(ancestor.type));
        if (!component || !isComponent(context, component)) return;
        const variable = context.sourceCode.getScope(node).set.get(argument.name);
        const declarator = variable?.defs[0]?.node;
        const onlyReturned = variable?.references.filter(reference => !reference.init).length === 1;
        if (declarator?.type === 'VariableDeclarator' && isJsx(declarator.init ?? {}) && onlyReturned) {
          context.report({ node, messageId: 'variable', data: { name: argument.name } });
        }
      },
    };
  },
};
