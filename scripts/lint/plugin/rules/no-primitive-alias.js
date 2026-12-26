/**
 * A type alias for a bare primitive (`type UserId = string`) is disconnected
 * from the type it stands for. Derive it from the source (`User['id']`), or
 * brand it when it must not mix with other strings.
 */

const PRIMITIVES = new Map([['TSStringKeyword', 'string'], ['TSNumberKeyword', 'number'], ['TSBooleanKeyword', 'boolean'], ['TSBigIntKeyword', 'bigint']]);

module.exports = {
  meta: {
    type: 'suggestion',
    scope: 'code',
    docs: { description: 'No type alias for a bare primitive' },
    messages: { alias: "Type '{{name}}' is a bare {{type}}, disconnected from its source. Derive it (User['id']), or use the primitive directly." },
    schema: [],
  },
  create(context) {
    return {
      TSTypeAliasDeclaration(node) {
        const type = PRIMITIVES.get(node.typeAnnotation.type);
        if (type) context.report({ node, messageId: 'alias', data: { name: node.id.name, type } });
      },
    };
  },
};
