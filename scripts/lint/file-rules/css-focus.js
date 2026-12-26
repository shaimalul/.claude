/**
 * Focus check from accessibility-patterns: an outline removed with nothing in
 * its place hides keyboard focus. A replacement is a box-shadow or another
 * outline in the same rule, or a :focus-visible or :focus-within rule in the file that draws one.
 */

const { problem } = require('./common');

const REMOVES_OUTLINE = ({ property, value }) => property === 'outline' && /^(?:none|0(?:px)?)(?:\s*!important)?$/.test(value);
const DRAWS_FOCUS = ({ property, value }) => (property === 'box-shadow' && value !== 'none') || (/^outline(?:-style|-width)?$/.test(property) && !REMOVES_OUTLINE({ property: 'outline', value }));

function checkFocus(list) {
  const focusVisibleDraws = list.some(declaration => declaration.context.some(selector => /:focus-(?:visible|within)/.test(selector)) && DRAWS_FOCUS(declaration));
  if (focusVisibleDraws) return [];
  return list.filter(REMOVES_OUTLINE)
    .filter(({ block }) => !list.some(other => other.block === block && DRAWS_FOCUS(other)))
    .map(({ line }) => problem('css/focus-outline', line, 'outline removed with no replacement hides keyboard focus. Draw focus in a :focus-visible rule (outline or box-shadow) in this file.'));
}

module.exports = { checkFocus };
