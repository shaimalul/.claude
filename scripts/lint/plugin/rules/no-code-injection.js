/**
 * Code and shell commands are never built from values. Checked for `eval`,
 * `new Function(value)`, and a shell command (`exec`, `execSync`, or `spawn`
 * with `shell: true`) whose text is a template or concatenation with values.
 * Constants (`${FILES.join(' ')}`) pass. `execFile('git', ['log', branch])` passes the values as arguments, out of
 * reach of the shell.
 */

const { calleeName, staticString, rootName, UPPER_SNAKE } = require('../ast');

const SHELL_CALL = /(?:^|\.)(?:exec|execSync)$/;
const SPAWN_CALL = /(?:^|\.)(?:spawn|spawnSync)$/;
// A value spliced into a command, unless it comes from an UPPER_SNAKE constant (`${FILES.join(' ')}`)
const isValue = node => node.type !== 'Literal' && !UPPER_SNAKE.test(rootName(node.type === 'CallExpression' ? node.callee : node));
const concatParts = node => (node.type === 'BinaryExpression' && node.operator === '+' ? [...concatParts(node.left), ...concatParts(node.right)] : [node]);
const isBuilt = node => (node?.type === 'TemplateLiteral' && node.expressions.some(isValue))
  || (node?.type === 'BinaryExpression' && node.operator === '+' && concatParts(node).some(isValue));
const usesShell = options => options?.type === 'ObjectExpression'
  && options.properties.some(property => property.key?.name === 'shell' && !(property.value.type === 'Literal' && property.value.value === false));

module.exports = {
  meta: {
    type: 'problem',
    scope: 'code',
    offInTests: true,
    docs: { description: 'No eval, new Function, or shell commands built from values' },
    messages: {
      eval: 'Code built at runtime runs whatever the value holds. Use a lookup table, JSON.parse, or a real parser instead of eval / new Function.',
      shell: 'A shell command built from a value is an injection hole. Use execFile / spawn with an argument array (no shell), and validate the values.',
    },
    schema: [],
  },
  create(context) {
    const isDynamicFunction = node => calleeName(node.callee) === 'Function' && node.arguments.some(arg => staticString(arg) === null);
    return {
      CallExpression(node) {
        const name = calleeName(node.callee);
        if (name === 'eval' || isDynamicFunction(node)) return context.report({ node, messageId: 'eval' });
        const [command, , options] = node.arguments;
        const shellOptions = node.arguments.find(arg => arg.type === 'ObjectExpression');
        const isShell = SHELL_CALL.test(name) || (SPAWN_CALL.test(name) && usesShell(shellOptions ?? options));
        if (isShell && isBuilt(command)) context.report({ node, messageId: 'shell' });
      },
      NewExpression(node) {
        if (isDynamicFunction(node)) context.report({ node, messageId: 'eval' });
      },
    };
  },
};
