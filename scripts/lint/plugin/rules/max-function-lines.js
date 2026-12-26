/**
 * Functions stay short: a helper within the function limit, a React
 * component (a PascalCase function that renders JSX) within the component limit.
 */

const { some, isJsx, calleeName } = require('../ast');
const { LIMITS } = require('../../limits');

/** The name a function is known by: its own, or the variable or property it is assigned to */
function nameOf(node) {
  if (node.id?.name) return node.id.name;
  let { parent } = node;
  // forwardRef((props, ref) => ...) and memo(...) name the component through the variable they are assigned to
  while (parent?.type === 'CallExpression' && /(?:^|\.)(?:forwardRef|memo)$/.test(calleeName(parent.callee))) parent = parent.parent;
  if (parent?.type === 'VariableDeclarator') return parent.id.name || '';
  if (parent?.type === 'Property' || parent?.type === 'MethodDefinition') return parent.key?.name || '';
  return '';
}

/** Lines of `node` that hold code: blank lines and comment-only lines do not count */
function codeLines(context, node) {
  const commentOnly = new Set();
  context.sourceCode.getAllComments().forEach(comment => {
    for (let line = comment.loc.start.line; line <= comment.loc.end.line; line += 1) commentOnly.add(line);
  });
  const { lines } = context.sourceCode;
  let count = 0;
  for (let line = node.loc.start.line; line <= node.loc.end.line; line += 1) {
    const text = lines[line - 1].trim();
    if (text && !(commentOnly.has(line) && /^(?:\/\/|\/\*|\*)/.test(text))) count += 1;
  }
  return count;
}

module.exports = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Functions and components stay within their line limits' },
    messages: { tooLong: '{{kind}} {{name}} has {{lines}} lines (max {{max}}). Extract helpers until it fits.' },
    schema: [],
  },
  create(context) {
    const check = node => {
      if (node.loc.end.line - node.loc.start.line < LIMITS.functionLines) return;
      const lines = codeLines(context, node);
      if (lines <= LIMITS.functionLines) return;
      const name = nameOf(node);
      const isComponent = /^[A-Z]/.test(name) && some(context, node.body, isJsx);
      const max = isComponent ? LIMITS.componentLines : LIMITS.functionLines;
      if (lines <= max) return;
      const kind = isComponent ? 'Component' : 'Function';
      context.report({ loc: node.loc.start, messageId: 'tooLong', data: { kind, name: name || '(anonymous)', lines, max } });
    };
    return { FunctionDeclaration: check, FunctionExpression: check, ArrowFunctionExpression: check };
  },
};
