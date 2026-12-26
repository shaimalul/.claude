/**
 * Enums: PascalCase name, UPPER_SNAKE_CASE keys, kebab-case string values.
 */

const PASCAL = /^[A-Z][A-Za-z0-9]*$/;
const { UPPER_SNAKE } = require('../ast');

const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// Values that are another system's contract, not a name this code chose: API constants, MIME types, i18n keys, paths
const CONTRACT_VALUE = value => UPPER_SNAKE.test(value) || /[./:]/.test(value);

module.exports = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Enum naming: PascalCase name, UPPER_SNAKE_CASE keys, kebab-case values' },
    messages: {
      name: "Enum '{{name}}' is not PascalCase.",
      key: "Enum key '{{name}}' is not UPPER_SNAKE_CASE.",
      value: "Enum value '{{value}}' is not kebab-case (e.g. 'super-admin').",
    },
    schema: [],
  },
  create(context) {
    return {
      TSEnumDeclaration(node) {
        if (!PASCAL.test(node.id.name)) context.report({ node: node.id, messageId: 'name', data: { name: node.id.name } });
        const members = node.body?.members || node.members || [];
        members.forEach(member => {
          const name = member.id.name ?? member.id.value;
          if (!UPPER_SNAKE.test(name)) context.report({ node: member.id, messageId: 'key', data: { name } });
          const value = member.initializer?.value;
          if (typeof value === 'string' && !KEBAB.test(value) && !CONTRACT_VALUE(value)) context.report({ node: member.initializer, messageId: 'value', data: { value } });
        });
      },
    };
  },
};
