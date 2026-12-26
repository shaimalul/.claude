/**
 * A property or parameter that may be left out is written `name?: T`, not
 * `name: T | undefined`. A parameter followed by required ones keeps the
 * union, since it cannot be optional there.
 */

const hasUndefined = annotation =>
  annotation?.typeAnnotation?.type === 'TSUnionType' && annotation.typeAnnotation.types.some(type => type.type === 'TSUndefinedKeyword');

const isRequired = param => param.type === 'Identifier' && !param.optional;

module.exports = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Use name?: T instead of name: T | undefined' },
    messages: { optional: "Write '{{name}}?: ...' instead of a union with undefined." },
    schema: [],
  },
  create(context) {
    const report = (node, name) => context.report({ node, messageId: 'optional', data: { name } });
    const checkParams = fn =>
      fn.params.forEach((param, index) => {
        const laterRequired = fn.params.slice(index + 1).some(isRequired);
        if (isRequired(param) && hasUndefined(param.typeAnnotation) && !laterRequired) report(param, param.name);
      });
    return {
      TSPropertySignature(node) {
        if (!node.optional && hasUndefined(node.typeAnnotation)) report(node, node.key.name || node.key.value);
      },
      FunctionDeclaration: checkParams,
      FunctionExpression: checkParams,
      ArrowFunctionExpression: checkParams,
    };
  },
};
