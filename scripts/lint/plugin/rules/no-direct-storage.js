/**
 * Components never touch localStorage or sessionStorage: storage goes through
 * a storage service, so it can be swapped and tested at one seam.
 */

const { isComponentFile } = require('../ast');

const STORAGE = new Set(['localStorage', 'sessionStorage']);

module.exports = {
  meta: {
    type: 'suggestion',
    docs: { description: 'No direct localStorage or sessionStorage in components' },
    messages: { storage: '{{name}} used in a component. Read and write it through a storage service (storageService) and a hook.' },
    schema: [],
  },
  create(context) {
    if (!isComponentFile(context.filename)) return {};
    return {
      Identifier(node) {
        const { parent } = node;
        if (!STORAGE.has(node.name) || parent.type !== 'MemberExpression') return;
        const isStorageObject = parent.object === node || (parent.property === node && parent.object.name === 'window');
        if (!isStorageObject) return;
        context.report({ node, messageId: 'storage', data: { name: node.name } });
      },
    };
  },
};
