/**
 * Which `vi.mock` / `jest.mock` targets are allowed: test utilities, and the
 * system boundaries (node built-ins for file I/O, time). The rest is a
 * third-party library or a production module, both of which fail the
 * Library Swap Test.
 */

const { builtinModules } = require('module');
const { calleeName, staticString } = require('./ast');

const MOCK_CALLS = new Set(['vi.mock', 'vi.doMock', 'jest.mock', 'jest.doMock', 'jest.unstable_mockModule', 'mock.module']);
const TEST_UTILITY = /(?:^|\/)(?:__mocks__|__tests__|tests?|test-utils|testing|fixtures|mocks|stubs|support)(?:\/|$)|\.(?:test|spec|mock|fixture)s?(?:\.[jt]sx?)?$/;
// Providers and wrappers a component test renders inside, not logic under test
const PROVIDER = /(?:^|\/)(?:context|contexts|providers?)(?:\/|$)|Provider(?:\.[jt]sx?)?$/;
const BUILTINS = new Set(builtinModules.flatMap(name => [name, `node:${name}`]));
// Framework runtime modules a unit test cannot load outside the framework
const FRAMEWORK_RUNTIME = /^(?:next\/(?:navigation|headers|router|cache|server|font\/.+|image|dynamic)|server-only|client-only|\$app\/.+|\$env\/.+|virtual:.+|expo-router)$/;
// Path aliases a project maps to its own source
const ALIAS = /^(?:@\/|~\/|#|src\/|app\/)/;

/** The module a mock call targets, or null when it is not a mock call with a static target */
function mockTarget(node) {
  if (!MOCK_CALLS.has(calleeName(node.callee))) return null;
  return staticString(node.arguments[0]);
}

const isBuiltin = target => BUILTINS.has(target) || BUILTINS.has(target.split('/')[0]) || FRAMEWORK_RUNTIME.test(target);
const isLocal = target => target.startsWith('.') || ALIAS.test(target);
const isAllowedLocal = target => TEST_UTILITY.test(target) || PROVIDER.test(target);

module.exports = { mockTarget, isBuiltin, isLocal, isAllowedLocal };
