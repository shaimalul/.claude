/**
 * Interfaces are named for what they are, without an `I` prefix.
 */

module.exports = {
  meta: {
    type: 'suggestion',
    docs: { description: 'No I prefix on interface names' },
    messages: { prefix: "Interface '{{name}}' has an I prefix. Name it '{{suggested}}'." },
    schema: [],
  },
  create(context) {
    return {
      TSInterfaceDeclaration(node) {
        const { name } = node.id;
        // IFrame, IPhone, IPad: the I is part of the word
        if (/^I[A-Z][a-z]/.test(name) && !/^I(?:Frame|Phone|Pad|Pod|Mac|Cloud|Watch)/.test(name)) context.report({ node: node.id, messageId: 'prefix', data: { name, suggested: name.slice(1) } });
      },
    };
  },
};
