/**
 * A constant a component declares (a fixed string, number, or a literal
 * object of them) lives at module level, so it is built once and a reader
 * sees it is configuration, not render state.
 */

const { isComponent, functionName } = require('../react-ast');

/** A value fixed at write time: a primitive literal, or an array or object of them */
function isFixed(node) {
  if (!node) return false;
  if (node.type === 'TSAsExpression' || node.type === 'TSSatisfiesExpression') return isFixed(node.expression);
  if (node.type === 'Literal') return node.regex === undefined;
  if (node.type === 'TemplateLiteral') return node.expressions.length === 0;
  if (node.type === 'UnaryExpression') return node.operator === '-' && node.argument.type === 'Literal';
  if (node.type === 'ArrayExpression') return node.elements.length > 0 && node.elements.every(isFixed);
  if (node.type === 'ObjectExpression') {
    return node.properties.length > 0 && node.properties.every(property => property.type === 'Property' && !property.computed && isFixed(property.value));
  }
  return false;
}

const MUTATORS = new Set(['push', 'pop', 'shift', 'unshift', 'splice', 'sort', 'reverse', 'fill', 'set', 'delete', 'add', 'clear']);

/** Whether a reference changes the value: `list.push(x)`, `obj.key = x`, `delete obj.key` */
function mutates({ identifier }) {
  const member = identifier.parent;
  if (member?.type !== 'MemberExpression' || member.object !== identifier) return false;
  const user = member.parent;
  if (user.type === 'CallExpression' && user.callee === member) return MUTATORS.has(member.property.name);
  return (user.type === 'AssignmentExpression' && user.left === member) || user.type === 'UpdateExpression' || (user.type === 'UnaryExpression' && user.operator === 'delete');
}

module.exports = {
  meta: {
    type: 'suggestion',
    scope: 'code',
    offInTests: true,
    docs: { description: 'Fixed constants are declared outside the component' },
    messages: { inside: "Constant '{{name}}' holds a fixed value inside component '{{component}}'. Move it to module level as UPPER_SNAKE_CASE." },
    schema: [],
  },
  create(context) {
    const check = fn => {
      if (fn.body.type !== 'BlockStatement' || !isComponent(context, fn)) return;
      fn.body.body.filter(statement => statement.type === 'VariableDeclaration' && statement.kind === 'const')
        .flatMap(statement => statement.declarations)
        .filter(declarator => declarator.id.type === 'Identifier' && isFixed(declarator.init))
        .filter(declarator => !context.sourceCode.getDeclaredVariables(declarator).some(variable => variable.references.some(mutates)))
        .forEach(declarator => context.report({ node: declarator, messageId: 'inside', data: { name: declarator.id.name, component: functionName(fn) } }));
    };
    return { FunctionDeclaration: check, FunctionExpression: check, ArrowFunctionExpression: check };
  },
};
