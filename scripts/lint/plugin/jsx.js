/**
 * JSX helpers shared by the accessibility rules: an element's tag name, its
 * attributes, and whether a spread may supply attributes the rule cannot see.
 */

const { staticString } = require('./ast');

/** `button` for `<button>`, `Icon` for `<Icon>`, `Foo.Bar` for `<Foo.Bar>` */
function tagName(name) {
  if (name.type === 'JSXIdentifier') return name.name;
  if (name.type === 'JSXMemberExpression') return `${tagName(name.object)}.${name.property.name}`;
  return '';
}

/** A lowercase tag is a DOM element; a capitalised or dotted one is a component */
const isDomTag = name => /^[a-z][a-z0-9-]*$/.test(name);

const attribute = (opening, name) => opening.attributes.find(attr => attr.type === 'JSXAttribute' && attr.name.name === name);
const hasSpread = opening => opening.attributes.some(attr => attr.type === 'JSXSpreadAttribute');

/** The attribute's string value when written as a literal, else null (absent or an expression) */
function literalAttribute(opening, name) {
  const value = attribute(opening, name)?.value;
  return staticString(value?.type === 'JSXExpressionContainer' ? value.expression : value);
}

const hasAnyAttribute = (opening, names) => names.some(name => attribute(opening, name));

module.exports = { tagName, isDomTag, attribute, hasSpread, literalAttribute, hasAnyAttribute };
