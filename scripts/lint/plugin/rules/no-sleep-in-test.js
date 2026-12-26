/**
 * A fixed sleep makes a test slow when the wait is too long and flaky when it
 * is too short. Control time with fake timers, or wait for the outcome.
 */

const { calleeName, isFunction, some } = require('../ast');

const SLEEP_HELPERS = /^(?:sleep|delay|wait|pause)$/;
// Callbacks that build a mocked response: a delay there simulates a slow server, not a sleeping test
const RESPONSE_BUILDERS = /^(?:http|rest|graphql|ws)\.\w+$|\.(?:mockImplementation|mockImplementationOnce|reply|replyWithError)$/;

/** Whether the sleep sits in a callback that builds a mocked response */
function inResponseBuilder(node) {
  for (let child = node, parent = node.parent; parent; child = parent, parent = parent.parent) {
    if (isFunction(child) && parent.type === 'CallExpression' && RESPONSE_BUILDERS.test(calleeName(parent.callee))) return true;
  }
  return false;
}

const isZero = node => node?.type === 'Literal' && node.value === 0;
const isPositiveNumber = node => node?.type === 'Literal' && typeof node.value === 'number' && node.value > 0;

/**
 * `await new Promise(r => setTimeout(r, ms))` with a delay that is not 0 (0 only yields to the event loop).
 * A delayed promise a mock returns is a slow response, not a sleep, so only an awaited one counts.
 */
function isPromiseSleep(context, node) {
  const executor = node.arguments[0];
  if (calleeName(node.callee) !== 'Promise' || !isFunction(executor) || node.parent.type !== 'AwaitExpression') return false;
  return some(context, executor.body, child =>
    child.type === 'CallExpression' && /^(?:window\.|global\.|globalThis\.)?setTimeout$/.test(calleeName(child.callee)) && !isZero(child.arguments[1]));
}

/** `page.waitForTimeout(ms)`, `cy.wait(1000)`, and `sleep(300)`-style helpers */
function isTimedWait(node) {
  const name = calleeName(node.callee);
  if (/(?:^|\.)waitForTimeout$/.test(name)) return true;
  const [arg] = node.arguments;
  const awaited = node.parent.type === 'AwaitExpression';
  return (name === 'cy.wait' || SLEEP_HELPERS.test(name) && awaited) && node.arguments.length === 1 && isPositiveNumber(arg);
}

/** Whether the sleep is the pause of a poll: a while or do-while loop that waits for its condition */
function inPollLoop(node) {
  for (let current = node; current.parent; current = current.parent) {
    const { parent } = current;
    if ((parent.type === 'WhileStatement' || parent.type === 'DoWhileStatement') && parent.body === current) return true;
    if (/Function/.test(parent.type)) return false;
  }
  return false;
}

module.exports = {
  meta: {
    type: 'problem',
    scope: 'test',
    docs: { description: 'No fixed sleeps in tests' },
    messages: {
      sleep: "A fixed sleep makes the test slow and flaky. Use fake timers (vi.useFakeTimers + vi.advanceTimersByTime), or wait for the outcome: findBy*/waitFor, Playwright's auto-waiting expect, Cypress cy.wait('@alias').",
    },
    schema: [],
  },
  create(context) {
    return {
      NewExpression(node) {
        if (isPromiseSleep(context, node) && !inResponseBuilder(node) && !inPollLoop(node)) context.report({ node, messageId: 'sleep' });
      },
      CallExpression(node) {
        if (isTimedWait(node) && !inResponseBuilder(node) && !inPollLoop(node)) context.report({ node, messageId: 'sleep' });
      },
    };
  },
};
