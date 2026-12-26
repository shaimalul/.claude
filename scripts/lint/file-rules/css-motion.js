/**
 * Motion checks from ui-taste and accessibility-patterns: name what moves
 * (never `all`), move with transform and opacity, start fast (no ease-in),
 * never grow from scale(0), and give anything that moves a reduced-motion
 * override per component, never by zeroing the global duration tokens.
 */

const { problem } = require('./common');

const TRANSITION = /^transition(?:-property)?$/;
const TIMING = /^(?:transition|animation)(?:-timing-function)?$/;
const TIMING_WORDS = /^(?:ease|ease-in|ease-out|ease-in-out|linear|step-start|step-end|initial|inherit|unset|normal|allow-discrete)$/;
// Layout properties; height and max-height stay allowed for a measured accordion
const LAYOUT = /^(?:(?:min-|max-)?width|top|left|right|bottom|inset(?:-[a-z-]+)?|margin(?:-[a-z-]+)?|padding(?:-[a-z-]+)?)$/;
const MOVES = /\b(?:translate[XYZ3d]*|scale[XYZ3d]*|rotate[XYZ3d]*)\(|^(?:translate|scale|rotate)$/;
const IS_KEYFRAMES = selector => /^@(?:-webkit-)?keyframes\b/.test(selector);
const IS_REDUCED = selector => /prefers-reduced-motion/.test(selector);

const splitList = value => value.split(/,(?![^(]*\))/).map(item => item.trim());
const isToken = item => /^(?:var\(|\$|[\w-]+\.\$)/.test(item);

/** The property a transition item animates: its first word that is not a time or a timing word; 'all' when none */
const transitionedProperty = item => item.split(/\s+(?![^(]*\))/).find(word => /^-?[a-z][a-z-]*$/.test(word) && !TIMING_WORDS.test(word)) || 'all';

function checkTransition({ property, value, line }) {
  if (!TRANSITION.test(property) || /^none(?:\s*!important)?$/.test(value)) return [];
  const animated = splitList(value).filter(item => !isToken(item)).map(transitionedProperty);
  return [
    ...(animated.includes('all') ? [problem('css/no-transition-all', line, `${property}: ${value} animates every property, including ones nobody chose. Name them: transform 200ms var(--ease-out), opacity 150ms var(--ease-out).`)] : []),
    ...animated.filter(name => LAYOUT.test(name)).map(name => problem('css/animate-transform-opacity', line, `Transition on ${name} runs layout every frame. Animate transform or opacity instead.`)),
  ];
}

function checkDeclaration(declaration) {
  const { property, value, line, context } = declaration;
  const problems = checkTransition(declaration);
  if (context.some(IS_KEYFRAMES) && LAYOUT.test(property)) problems.push(problem('css/animate-transform-opacity', line, `@keyframes animates ${property}, which runs layout every frame. Animate transform or opacity instead.`));
  if (TIMING.test(property) && /(?:^|[\s,])ease-in(?:$|[\s,])/.test(value)) problems.push(problem('css/no-ease-in', line, 'ease-in starts slow, so the UI feels late. Use an ease-out curve (a --ease-out token).'));
  if (/\bscale\(\s*0\s*(?:,\s*0\s*)?\)/.test(value) || (property === 'scale' && value === '0')) problems.push(problem('css/no-scale-zero', line, 'Nothing grows from nothing. Start at scale(0.95) with opacity: 0.'));
  return problems;
}

const movesSomething = ({ property, value, context }) => (context.some(IS_KEYFRAMES) && (property === 'transform' || LAYOUT.test(property)))
  || (TRANSITION.test(property) && splitList(value).some(item => MOVES.test(transitionedProperty(item)) || /^transform$/.test(transitionedProperty(item))));

const isRootMotionReset = ({ property, value, context, custom }) => custom && /duration|motion|transition|animation/.test(property)
  && /^0(?:m?s)?$/.test(value) && context.some(IS_REDUCED) && /(?:^|,\s*)(?::root|html)$/.test(context.at(-1));

/** Whole-file checks: a reduced-motion override for movement, and no zeroed global tokens */
function checkMotionFile(list) {
  const firstMove = list.find(movesSomething);
  const hasOverride = list.some(({ context }) => context.some(IS_REDUCED));
  return [
    ...(firstMove && !hasOverride ? [problem('css/reduced-motion', firstMove.line, 'Movement with no reduced-motion override. Add @media (prefers-reduced-motion: reduce) that sets animation: none or transition: none on the parts that move; keep color and opacity feedback.')] : []),
    ...list.filter(isRootMotionReset).map(({ line, property }) => problem('css/no-root-motion-reset', line, `${property}: 0 in :root kills every hover and focus transition too. Stop the movement per component inside the media query instead.`)),
  ];
}

module.exports = { checkDeclaration, checkMotionFile };
