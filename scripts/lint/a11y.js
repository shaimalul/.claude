/**
 * The accessibility rules: the recommended set of eslint-plugin-jsx-a11y-x (the
 * eslint-community fork that supports ESLint 10), made errors, plus the extra checks
 * accessibility-patterns asks for. Its rules keep the `jsx-a11y/` ids. They run on
 * DOM elements in JSX. Two jsx-a11y rules are patched where they misfire on
 * correct code: content rules skip i18n `<Trans>` placeholders (`<a />` that
 * Trans fills with the translated text), and no-access-key skips components,
 * where `accessKey` is an ordinary prop name. no-autofocus checks DOM elements
 * only: on a component, `autoFocus` is a prop the component passes on, and in
 * the code checked it sat on fields inside dialogs and popovers, where moving
 * focus on open is right.
 */

const fork = require('eslint-plugin-jsx-a11y-x');

const jsxA11yPlugin = fork.default ?? fork;
const FORK_PREFIX = /^jsx-a11y-x\//;
const { tagName, isDomTag } = require('./plugin/jsx');

const EXTRA = ['anchor-ambiguous-text', 'no-aria-hidden-on-focusable'];
const OPTIONS = { 'jsx-a11y/no-autofocus': ['error', { ignoreNonDOM: true }] };

const asError = setting => (Array.isArray(setting) ? ['error', ...setting.slice(1)] : 'error');
const isOff = setting => setting === 'off' || (Array.isArray(setting) && setting[0] === 'off');

const openingOf = node => (node.type === 'JSXOpeningElement' ? node : node.parent);
const isTrans = node => ['JSXElement', 'JSXOpeningElement'].includes(node.type) && /(?:^|\.)Trans$/.test(tagName((node.openingElement ?? node).name));

function insideTrans(node) {
  for (let ancestor = node.parent; ancestor; ancestor = ancestor.parent) if (isTrans(ancestor)) return true;
  return false;
}

/** The rule, with every report that `skip(node)` matches dropped */
const withoutReports = (rule, skip) => ({
  ...rule,
  create: context => rule.create(Object.create(context, { report: { value: descriptor => skip(descriptor.node) || context.report(descriptor) } })),
});

const PATCHES = {
  'anchor-has-content': node => insideTrans(openingOf(node)),
  'heading-has-content': node => insideTrans(openingOf(node)),
  'no-access-key': node => !isDomTag(tagName(openingOf(node).name)),
};

const jsxA11y = {
  ...jsxA11yPlugin,
  rules: { ...jsxA11yPlugin.rules, ...Object.fromEntries(Object.entries(PATCHES).map(([name, skip]) => [name, withoutReports(jsxA11yPlugin.rules[name], skip)])) },
};

const a11yRules = {
  ...Object.fromEntries(Object.entries(jsxA11yPlugin.configs.recommended.rules).filter(([, setting]) => !isOff(setting)).map(([name, setting]) => [name.replace(FORK_PREFIX, 'jsx-a11y/'), asError(setting)])),
  ...Object.fromEntries(EXTRA.map(name => [`jsx-a11y/${name}`, 'error'])),
  ...OPTIONS,
};

module.exports = { jsxA11y, a11yRules };
