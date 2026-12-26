/**
 * Tool-call arguments come from the model, so they are untrusted input:
 * parse them with the tool's schema. Checked for `JSON.parse(x.arguments)`
 * or `JSON.parse(x.function.arguments)` that is not itself handed to a
 * schema call (parse, safeParse, validate).
 */

const { calleeName } = require('../ast');

const VALIDATE_CALL = /(?:^|\.)(?:\w*[Pp]arse\w*|\w*[Vv]alidat\w*|assert\w*|decode)$/;

module.exports = {
  meta: {
    type: 'problem',
    scope: 'code',
    offInTests: true,
    docs: { description: 'Validate LLM tool-call arguments with a schema' },
    messages: { unvalidated: "Tool arguments from the model are used unchecked. Parse them with the tool's schema: toolSchema.parse(JSON.parse(call.function.arguments)), and return the error to the model when it fails." },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        const [argument] = node.arguments;
        if (calleeName(node.callee) !== 'JSON.parse' || argument?.type !== 'MemberExpression' || argument.property.name !== 'arguments') return;
        const { parent } = node;
        const isValidated = parent.type === 'CallExpression' && parent.arguments.includes(node) && VALIDATE_CALL.test(calleeName(parent.callee));
        if (!isValidated) context.report({ node, messageId: 'unvalidated' });
      },
    };
  },
};
