/**
 * The ui-taste tells a script can see in CSS: the look a model reaches for
 * by default (gradient text, glows, blurred color blobs, frosted glass, thick
 * side stripes, and decoration that loops forever). A vendor prefix counts.
 */

const { problem } = require('./common');

const PX_PER_EM = 16;
const BLOB_BLUR_PX = 20;
const GLOW_BLUR_PX = 8;
const STRIPE_MAX_PX = 2;
// A loop is allowed where it says work is in progress
const LOADER = /spin|load|skeleton|progress|busy|indeterminate|pending/i;

const bare = property => property.replace(/^-(?:webkit|moz|ms|o)-/, '');
const toPx = (number, unit) => Number(number) * (unit === 'px' ? 1 : PX_PER_EM);
const layersOf = value => value.split(/,(?![^(]*\))/).map(layer => layer.trim());

/** A shadow layer with no offset and a wide blur: light around the box, not a shadow under it */
const isGlow = layer => {
  const match = /(?:^|\s)0(?:px)?\s+0(?:px)?\s+(\d*\.?\d+)(px|r?em)\b/.exec(layer);
  return Boolean(match) && toPx(match[1], match[2]) >= GLOW_BLUR_PX;
};

const blurPx = value => {
  const match = /\bblur\(\s*(\d*\.?\d+)(px|r?em)\s*\)/.exec(value);
  return match ? toPx(match[1], match[2]) : 0;
};

const STRIPE_SIDE = /^border-(?:left|inline-start)(?:-width)?$/;
const stripePx = value => {
  const match = /^(\d*\.?\d+)(px|r?em)\b/.exec(value);
  return match ? toPx(match[1], match[2]) : 0;
};

const CHECKS = [
  {
    rule: 'css/no-gradient-text',
    hits: (property, value) => property === 'background-clip' && /\btext\b/.test(value),
    message: 'Gradient-filled text reads as AI-made. Use solid ink from the palette.',
  },
  {
    rule: 'css/no-glow',
    hits: (property, value) => /^(?:box|text)-shadow$/.test(property) && layersOf(value).some(isGlow),
    message: 'A glow (no offset, wide blur) reads as AI-made. Give the shadow an offset and a neutral color, or drop it.',
  },
  {
    rule: 'css/no-blur-blob',
    hits: (property, value) => property === 'filter' && blurPx(value) >= BLOB_BLUR_PX,
    message: 'A heavy blur makes the ambient color blobs of generated pages. Use a plain ground.',
  },
  {
    rule: 'css/no-glass',
    hits: (property, value) => property === 'backdrop-filter' && /\bblur\(/.test(value),
    message: 'Frosted glass reads as AI-made. Use an opaque surface from the palette.',
  },
  {
    rule: 'css/no-accent-stripe',
    hits: (property, value) => STRIPE_SIDE.test(property) && stripePx(value) > STRIPE_MAX_PX,
    message: 'A thick colored stripe on one edge reads as AI-made. Mark the block with type, space, or a background tint; a rule stays at 1 to 2px.',
  },
  {
    rule: 'css/no-looping-animation',
    hits: (property, value, context) => /^animation(?:-iteration-count)?$/.test(property) && /\binfinite\b/.test(value)
      && !LOADER.test(`${value} ${context.join(' ')}`),
    message: 'Decoration that loops forever (pulsing dots, shimmer, marquees, rotating borders) reads as AI-made. Animate only in answer to a user action; a loop is for a loader (name it spinner, loading, or skeleton).',
  },
];

function checkTells({ property, value, line, context }) {
  const name = bare(property);
  return CHECKS.filter(check => check.hits(name, value, context)).map(check => problem(check.rule, line, check.message));
}

module.exports = { checkTells };
