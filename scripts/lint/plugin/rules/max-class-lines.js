/**
 * A class over the line limit does more than one thing: decompose it.
 */

const { LIMITS } = require('../../limits');

module.exports = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Classes stay within a line limit' },
    messages: { tooLong: 'Class {{name}} has {{lines}} lines (max {{max}}). Split it into smaller classes or modules.' },
    schema: [{ type: 'object', properties: { max: { type: 'integer', minimum: 1 } }, additionalProperties: false }],
  },
  create(context) {
    const max = context.options[0]?.max ?? LIMITS.classLines;
    const check = node => {
      const lines = node.loc.end.line - node.loc.start.line + 1;
      if (lines <= max) return;
      const name = node.id?.name || '(anonymous)';
      context.report({ loc: node.loc.start, messageId: 'tooLong', data: { name, lines, max } });
    };
    return { ClassDeclaration: check, ClassExpression: check };
  },
};
