/**
 * Component styles live in CSS modules: a component that imports its own
 * global stylesheet (`import './Card.scss'`) leaks class names into every
 * page. App entry files (main, index, bootstrap, *App, layout) may load
 * global styles, and package stylesheets are imported as the package ships them.
 */

const GLOBAL_STYLESHEET = /^\.{1,2}\/.*?([^/]+)\.(s?css|less)$/;
const ENTRY_FILE = /(?:^|\/)(?:main|index|bootstrap|_app|layout|[A-Za-z]*App)\.[jt]sx?$/;

module.exports = {
  meta: {
    type: 'suggestion',
    scope: 'code',
    offInTests: true,
    docs: { description: 'Components import CSS modules, not global stylesheets' },
    messages: { global: "Global stylesheet '{{source}}' imported by a component. Rename it to {{name}}.module.{{ext}} and use its classes (import styles from './{{name}}.module.{{ext}}')." },
    schema: [],
  },
  create(context) {
    if (ENTRY_FILE.test(context.filename)) return {};
    return {
      ImportDeclaration(node) {
        const source = node.source.value;
        const match = GLOBAL_STYLESHEET.exec(source);
        if (!match || match[1].endsWith('.module')) return;
        context.report({ node, messageId: 'global', data: { source, name: match[1], ext: match[2] } });
      },
    };
  },
};
