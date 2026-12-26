/**
 * RTL checks from styling-rtl: a declaration that sets left and right on its
 * own breaks a right-to-left layout. Physical longhands get their logical
 * name; a shorthand whose left and right values differ gets its block and
 * inline split. Inside an rtl or ltr context the physical value is the override itself.
 */

const { problem } = require('./common');

const LOGICAL = {
  'margin-left': 'margin-inline-start', 'margin-right': 'margin-inline-end',
  'padding-left': 'padding-inline-start', 'padding-right': 'padding-inline-end',
  'border-left': 'border-inline-start', 'border-right': 'border-inline-end',
  left: 'inset-inline-start', right: 'inset-inline-end',
  'border-top-left-radius': 'border-start-start-radius', 'border-top-right-radius': 'border-start-end-radius',
  'border-bottom-left-radius': 'border-end-start-radius', 'border-bottom-right-radius': 'border-end-end-radius',
};
const PHYSICAL_FAMILY = /^(border|scroll-margin|scroll-padding)-(left|right)(-[a-z]+)?$/;
const DIRECTIONAL_VALUE = new Set(['text-align', 'float', 'clear']);
const BOX_SHORTHANDS = new Set(['margin', 'padding', 'inset', 'border-width', 'border-style', 'border-color', 'scroll-margin', 'scroll-padding']);
const DIRECTION_CONTEXT = /(?:\[dir=?["']?(?:rtl|ltr)|:dir\((?:rtl|ltr)\)|\.rtl\b|\.ltr\b)/;

const mirrorOf = property => property.replace(/left|right/, side => (side === 'left' ? 'right' : 'left'));
// left and right set together to one value stretch or center the box the same way in both directions
const isSymmetric = ({ property, value }, siblings) => (/^(?:left|right): 50%$/.test(`${property}: ${value}`)
  || siblings.some(other => other.property === mirrorOf(property) && other.value === value));

const tokens = value => value.replace(/\s*!important$/, '').split(/\s+(?![^(]*\))/);

function logicalName(property) {
  if (LOGICAL[property]) return LOGICAL[property];
  const match = PHYSICAL_FAMILY.exec(property);
  return match && `${match[1]}-inline-${match[2] === 'left' ? 'start' : 'end'}${match[3] || ''}`;
}

/** The fix for a four-value shorthand whose right and left differ, else null */
function asymmetricShorthand(property, value) {
  const parts = tokens(value);
  if (BOX_SHORTHANDS.has(property) && parts.length === 4 && parts[1] !== parts[3]) {
    return `${property}-block: ${parts[0]} ${parts[2]}; ${property}-inline: ${parts[3]} ${parts[1]}`;
  }
  if (property !== 'border-radius' || value.includes('/')) return null;
  const [topLeft, topRight = topLeft, bottomRight = topLeft, bottomLeft = topRight] = parts;
  const mirrored = topLeft === topRight && bottomRight === bottomLeft;
  return mirrored ? null : 'border-start-start-radius, border-start-end-radius, border-end-end-radius, border-end-start-radius';
}

function checkRtl({ property, value, line, context }, siblings) {
  if (context.some(selector => DIRECTION_CONTEXT.test(selector))) return [];
  const replacement = logicalName(property);
  if (replacement && isSymmetric({ property, value }, siblings)) return [];
  if (replacement) return [problem('css/logical-properties', line, `${property} breaks RTL. Use ${replacement}.`)];
  if (DIRECTIONAL_VALUE.has(property) && /\b(?:left|right)\b/.test(value)) {
    const fix = property === 'text-align' ? 'start or end' : 'inline-start or inline-end';
    return [problem('css/logical-properties', line, `${property}: ${value} breaks RTL. Use ${fix}.`)];
  }
  const split = asymmetricShorthand(property, value);
  return split ? [problem('css/logical-properties', line, `${property}: ${value} sets left and right differently, which breaks RTL. Use ${split}.`)] : [];
}

module.exports = { checkRtl };
