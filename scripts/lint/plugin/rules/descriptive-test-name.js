/**
 * A test name states the behaviour it proves, so a failure reads as a broken
 * requirement. 'works', 'test 1', and 'renders correctly' name nothing.
 */

const { staticString } = require('../ast');
const { isTestCall } = require('../test-ast');

const VAGUE = /^(?:(?:it |should |that )?(?:works?|working|runs?|passes)(?: (?:correctly|properly|fine|well|ok|as expected))?|(?:should )?(?:render|renders|display|displays|show|shows)(?: (?:correctly|properly|fine|ok|successfully|as expected|without (?:crashing|errors?)))?|test(?:s|ing)?(?: ?\d+)?|case ?\d+|basic|default|happy path|sanity|smoke|todo|\d+)$/i;

module.exports = {
  meta: {
    type: 'suggestion',
    scope: 'test',
    docs: { description: 'Test names describe the behaviour under test' },
    messages: {
      vague: "Test name '{{name}}' says nothing about the behaviour. Name what the user or caller sees: 'shows an error when the save fails'.",
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        if (!isTestCall(node)) return;
        const name = staticString(node.arguments[0]);
        if (name !== null && VAGUE.test(name.trim())) context.report({ node: node.arguments[0], messageId: 'vague', data: { name } });
      },
    };
  },
};
