/**
 * A test id that names a control (`save-button`, `email-input`) marks an
 * element that already has a role or a label. Query it the way a user finds
 * it, so the test also proves the control is accessible.
 */

const { staticString } = require('../ast');
const { queryOf } = require('../test-ast');

// Words in a test id, each mapped to the query that finds that element without the id
const ROLE_WORDS = {
  button: 'button', btn: 'button', link: 'link', checkbox: 'checkbox', radio: 'radio', switch: 'switch',
  tab: 'tab', menuitem: 'menuitem', option: 'option', combobox: 'combobox',
  heading: 'heading', dialog: 'dialog', textbox: 'textbox', input: null, textarea: null, searchbox: 'searchbox',
};
// Words after the role word that still name the control itself: `input-element`, `btn-primary`, `tab-0`
const TRAILING = /^(?:\d+|element|el|field|primary|secondary)$/;
// Native elements that carry the role a test id names; a stub `<div data-testid="x-button">` has none
const CONTROL_ELEMENTS = new Set(['button', 'a', 'input', 'textarea', 'select', 'option']);

const wordsOf = id => id.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

/** The role word a test id ends on (`save-button`), or undefined when the id names a part (`button-group`) */
function roleWordOf(id) {
  const words = wordsOf(id);
  while (words.length > 1 && TRAILING.test(words.at(-1))) words.pop();
  return Object.hasOwn(ROLE_WORDS, words.at(-1)) ? words.at(-1) : undefined;
}

/** Test ids this file puts on a non-control element, such as a stub component in a mock factory */
function stubIdsOf(node) {
  const name = node.name.name === 'data-testid' && staticString(node.value?.type === 'JSXExpressionContainer' ? node.value.expression : node.value);
  const element = node.parent.name;
  return name && !(element.type === 'JSXIdentifier' && CONTROL_ELEMENTS.has(element.name)) ? [name] : [];
}

const suggestionFor = word =>
  ROLE_WORDS[word] ? `getByRole('${ROLE_WORDS[word]}', { name }) (or the control's real role)` : "getByLabelText('<its label>') or getByRole('textbox', { name })";

module.exports = {
  meta: {
    type: 'suggestion',
    scope: 'test',
    docs: { description: 'Query a control by its role or label, not by a test id' },
    messages: {
      role: "Test id '{{id}}' names a control a user finds by its role or label. Use {{suggestion}}; keep getByTestId for elements with no role, label, or text.",
    },
    schema: [],
  },
  create(context) {
    const stubs = new Set();
    const queries = [];
    return {
      JSXAttribute(node) {
        stubIdsOf(node).forEach(id => stubs.add(id));
      },
      CallExpression(node) {
        const id = queryOf(node)?.by === 'TestId' && staticString(node.arguments[0]);
        const word = id && roleWordOf(id);
        if (word) queries.push({ node, id, word });
      },
      'Program:exit'() {
        for (const { node, id, word } of queries.filter(query => !stubs.has(query.id))) {
          context.report({ node, messageId: 'role', data: { id, suggestion: suggestionFor(word) } });
        }
      },
    };
  },
};
