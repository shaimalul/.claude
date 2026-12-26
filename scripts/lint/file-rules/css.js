/**
 * CSS and SCSS rules. From styling-rtl: logical properties for RTL (css-rtl.js),
 * color tokens instead of raw colors, spacing variables instead of px,
 * typography tokens instead of raw font sizes, and dvh/svh instead of a bare
 * 100vh, and named z-index layers; variable definitions ($x, --x) may hold raw values. From ui-taste and
 * accessibility-patterns: motion (css-motion.js) and focus (css-focus.js).
 */

const { problem } = require('./common');
const { declarations } = require('./css-parse');
const { checkRtl } = require('./css-rtl');
const { checkDeclaration, checkMotionFile } = require('./css-motion');
const { checkFocus } = require('./css-focus');
const { checkTells } = require('./css-tells');

const SPACING = /^(?:margin|padding|gap|row-gap|column-gap|inset)(?:-[a-z-]+)?$|^(?:min-|max-)?(?:width|height|block-size|inline-size)$/;
const RAW_COLOR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\(\s*\d/i;
const PX = /(?<![\w.$-])(\d*\.?\d+)px\b/g;
const RAW_FONT_SIZE = /(?<![\w.$-])(?:\d*\.)?\d+(?:px|rem|pt)\b/;
// Where a type scale is defined, not used: a mixin, or base styles on bare text elements
const TYPE_SCALE_CONTEXT = /^@mixin\b|^(?:html|body|:root|h[1-6]|p|small|pre|code|kbd|samp)(?:\s*,\s*(?:html|body|:root|h[1-6]|p|small|pre|code|kbd|samp))*$/;

/** The size part of a `font` shorthand: the token before an optional `/line-height` and the family */
function fontSizeOf(property, value) {
  if (property === 'font-size') return value;
  if (property !== 'font') return null;
  return value.split(/\s+/).find(part => /\d/.test(part) && !/^\d+$/.test(part)) ?? '';
}

function checkTokens({ property, value, line, context }, next) {
  const problems = [];
  if (RAW_COLOR.test(value)) problems.push(problem('css/no-raw-color', line, `Raw color in ${property}. Use a design system color token.`));
  const px = [...value.matchAll(PX)].some(([, number]) => Number(number) > 1);
  if (SPACING.test(property) && px) problems.push(problem('css/no-px-spacing', line, `px in ${property}. Use a shared spacing variable, or define a named variable for a one-off value.`));
  const definesScale = context.some(selector => TYPE_SCALE_CONTEXT.test(selector));
  if (!definesScale && RAW_FONT_SIZE.test(fontSizeOf(property, value) ?? '')) {
    problems.push(problem('css/no-raw-font-size', line, `Raw font size in ${property}. Use the design system's typography (its mixin, token, or Typography component), or a named $variable for a size it lacks.`));
  }
  const layer = property === 'z-index' && /^(\d+)(?:\s*!important)?$/.exec(value);
  if (layer && Number(layer[1]) > 10) problems.push(problem('css/no-z-index-literal', line, `Raw z-index ${layer[1]}. Use a named layer from the project's z-index scale ($z-modal, --z-toast); add the scale if there is none.`));
  const hasFallbackAfter = next?.property === property && /\b100[dsl]vh\b/.test(next.value);
  if (/\b100vh\b/.test(value) && !hasFallbackAfter) problems.push(problem('css/no-100vh', line, '100vh overflows on mobile Safari. Use 100dvh (app shells, modals) or 100svh (heroes).'));
  return problems;
}

function lintCss(text) {
  const all = declarations(text);
  const list = all.filter(declaration => !declaration.custom);
  const siblingsOf = ({ block }) => list.filter(other => other.block === block);
  const perDeclaration = list.flatMap((declaration, index) => [
    ...checkRtl(declaration, siblingsOf(declaration)), ...checkTokens(declaration, list[index + 1]), ...checkDeclaration(declaration),
    ...checkTells(declaration),
  ]);
  return [...perDeclaration, ...checkMotionFile(all), ...checkFocus(list)].sort((a, b) => a.line - b.line);
}

module.exports = { lintCss };
