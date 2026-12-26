/**
 * An effect that measures the DOM and stores the result in state runs after
 * paint, so the user sees one frame in the wrong place. Measure in
 * useLayoutEffect, which runs before paint. A measurement inside a nested
 * callback (ResizeObserver, a listener) runs later, so it is left alone.
 */

const { calleeName, isFunction } = require('../ast');
const { componentAround, stateSetters } = require('../react-ast');

const MEASURE_CALLS = /(?:^|\.)(?:getBoundingClientRect|getClientRects|getComputedStyle)$/;
const MEASURE_PROPS = /^(?:offset|client|scroll)(?:Width|Height|Top|Left)$/;

const measures = node => (node.type === 'CallExpression' && MEASURE_CALLS.test(calleeName(node.callee)))
  || (node.type === 'MemberExpression' && !node.computed && MEASURE_PROPS.test(node.property.name) && node.parent?.type !== 'AssignmentExpression');

/** Whether a node at the callback's own level matches; work inside a nested callback (an observer, a listener) runs later */
function ownLevel(context, callback, predicate) {
  let found = false;
  const visit = node => {
    if (!node || found || typeof node.type !== 'string') return;
    if (isFunction(node) && node !== callback) return;
    found = predicate(node);
    for (const key of context.sourceCode.visitorKeys[node.type] || []) [].concat(node[key]).forEach(visit);
  };
  visit(callback);
  return found;
}

module.exports = {
  meta: {
    type: 'suggestion',
    scope: 'code',
    docs: { description: 'DOM measurements that set state run in useLayoutEffect' },
    messages: { layout: 'This effect measures the DOM and sets state after paint, which flickers. Use useLayoutEffect.' },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        const [callback] = node.arguments;
        if (!/^(?:React\.)?useEffect$/.test(calleeName(node.callee)) || !isFunction(callback)) return;
        const component = componentAround(context, node);
        if (!component || !ownLevel(context, callback, measures)) return;
        const setters = stateSetters(component);
        if (ownLevel(context, callback, child => child.type === 'CallExpression' && setters.has(calleeName(child.callee)))) context.report({ node, messageId: 'layout' });
      },
    };
  },
};
