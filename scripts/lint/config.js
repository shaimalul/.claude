/**
 * The flat ESLint config that enforces the coding and testing rules in any
 * project. Exceptions are built in by file pattern; inline disable comments are
 * ignored, so an agent cannot switch a rule off.
 */

const tseslint = require('typescript-eslint');
const reactHooks = require('eslint-plugin-react-hooks');
const plugin = require('./plugin');
const { jsxA11y, a11yRules } = require('./a11y');
const { LIMITS } = require('./limits');
const { TEST_GLOBS } = require('./file-kinds');

const CODE = ['**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}'];
// Files whose framework requires a default export
const DEFAULT_EXPORT_FILES = [
  '**/*.config.*', '**/*rc.{js,cjs,mjs,ts}', '**/*.stories.*', '**/.storybook/**', '**/*.d.ts',
  '**/pages/**', '**/app/**/{page,layout,loading,error,global-error,not-found,template,default,route,head,opengraph-image,icon,sitemap,robots,manifest}.*',
  '**/app/routes/**', '**/src/routes/**', '**/*.worker.*', '**/middleware.*', '**/instrumentation.*',
  '**/app/**/_layout.*', '**/app/root.*', '**/app/entry.{client,server}.*', '**/gatsby-*.*',
  '**/global-setup.*', '**/global-teardown.*', '**/server/api/**', '**/server/routes/**', '**/server/middleware/**',
];
// Command-line programs, where console output is the interface
const CLI_FILES = ['**/scripts/**', '**/bin/**', '**/cli/**', '**/*.cli.*', '**/tools/**', '**/*.config.*'];
// The one module that may write to the console, so a later analytics or log service swaps in at one place
const LOGGER_FILES = ['**/logger.*', '**/logger/**'];
// The one module that may hold raw HTTP status numbers
const STATUS_FILES = ['**/httpStatus.*', '**/http-status.*', '**/httpStatusCodes.*'];
// Parameters that are mutated by design: framework objects, accumulators, drafts, errors, DOM nodes
const MUTABLE_PARAMS = /^(?:req|request|res|response|reply|ctx|context|draft|state|acc|accumulator|memo|map|result|out|e|err|error|event|evt|el|element|node|ref|module|exports|socket|ws|stream|config|window|globalThis|_.*)$/;

const own = name => `claude-rules/${name}`;

const codingRules = {
  'no-restricted-exports': ['error', { restrictDefaultExports: { direct: true, named: true, defaultFrom: true, namedFrom: true, namespaceFrom: true } }],
  '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
  '@typescript-eslint/no-explicit-any': 'error',
  'no-console': ['error', { allow: ['warn', 'error'] }],
  'no-nested-ternary': 'error',
  'no-empty': ['error', { allowEmptyCatch: false }],
  'no-param-reassign': ['error', { props: true, ignorePropertyModificationsForRegex: [MUTABLE_PARAMS.source] }],
  'max-depth': ['error', LIMITS.depth],
  'max-lines': ['error', { max: LIMITS.fileLines }],
  '@typescript-eslint/no-non-null-assertion': 'error',
  'react-hooks/rules-of-hooks': 'error',
  'react-hooks/exhaustive-deps': 'error',
  [own('max-function-lines')]: 'error',
  [own('max-class-lines')]: ['error', { max: LIMITS.classLines }],
  [own('no-narrating-comment')]: 'error',
  [own('no-disable-floating-promises')]: 'error',
  [own('no-barrel-index')]: 'error',
  [own('no-raw-http-status')]: 'error',
  [own('no-random-key')]: 'error',
  [own('no-inline-import')]: 'error',
  ...Object.fromEntries([
    'upper-snake-constants', 'enum-conventions', 'no-interface-prefix', 'prefer-optional-syntax', 'no-shadowing-react-event-import',
    'prefer-nullish-fallback', 'no-empty-fragment-return', 'no-direct-storage', 'no-fetch-in-component', 'no-fetch-in-effect',
    'effect-needs-cleanup', 'no-derived-state-effect', 'no-inline-style', 'no-onclick-navigation', 'single-component-per-file', 'layer-boundaries', 'label-in-name',
  ].map(name => [own(name), 'error'])),
};

const testRules = {
  [own('no-library-mock')]: 'error',
  [own('no-internal-mock')]: 'error',
  [own('no-internal-spy')]: 'error',
  [own('no-focused-or-skipped-test')]: 'error',
  [own('no-assertion-free-test')]: 'error',
  [own('await-async-test-calls')]: 'error',
  [own('prefer-user-event')]: 'error',
};

const off = names => Object.fromEntries(names.map(name => [name, 'off']));

// A rule file declares where it runs: `meta.scope` 'code' or 'test', `meta.offInTests` to spare test files,
// and `meta.needsPackage` when its fix uses a package the project may not have
const declared = Object.entries(plugin.rules).filter(([, rule]) => rule.meta?.scope);
const declaredOn = scope => Object.fromEntries(declared.filter(([, rule]) => rule.meta.scope === scope).map(([name]) => [own(name), 'error']));
const declaredOffInTests = declared.filter(([, rule]) => rule.meta.offInTests).map(([name]) => own(name));

/** Rules a test file is free of: tests may cast, be long, use raw statuses, and import after mocks */
const TEST_RELIEF = off([
  '@typescript-eslint/consistent-type-assertions', '@typescript-eslint/no-explicit-any', '@typescript-eslint/no-non-null-assertion', 'no-param-reassign',
  'max-lines', own('max-function-lines'), own('max-class-lines'), own('no-raw-http-status'), own('no-inline-import'),
  own('upper-snake-constants'), own('no-inline-style'), own('single-component-per-file'), own('no-direct-storage'), own('layer-boundaries'),
]);
// Storybook stories export one story per component variant
const STORIES = ['**/*.stories.*', '**/.storybook/**'];
// A story wires props, handlers, and providers inline on purpose
const STORY_RELIEF = ['single-component-per-file', 'no-inline-style', 'upper-snake-constants', 'max-function-lines', 'constants-outside-component',
  'no-nested-component', 'max-component-props', 'props-type-naming', 'handler-naming', 'no-setter-prop', 'no-unstable-context-value'].map(own);
// End-to-end specs assert inside page objects and helpers, so a test body with no expect is normal there
const E2E = ['**/cypress/**', '**/e2e/**', '**/playwright/**', '**/appium/**', '**/*.cy.*'];

/** The flat config; `hasPackage` says whether the linted project depends on a package */
function buildConfig(hasPackage = () => true) {
  const unusable = declared.filter(([, rule]) => rule.meta.needsPackage && !hasPackage(rule.meta.needsPackage)).map(([name]) => own(name));
  return [
    {
      files: CODE,
      languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
      plugins: { '@typescript-eslint': tseslint.plugin, 'react-hooks': reactHooks, 'jsx-a11y': jsxA11y, 'claude-rules': plugin },
      linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'off' },
      rules: { ...a11yRules, ...declaredOn('code'), ...codingRules },
    },
    { files: TEST_GLOBS, rules: { ...TEST_RELIEF, ...off(declaredOffInTests), ...declaredOn('test'), ...testRules } },
    { files: STORIES, rules: off(STORY_RELIEF) },
    { files: E2E, rules: off([own('no-assertion-free-test')]) },
    { files: DEFAULT_EXPORT_FILES, rules: off(['no-restricted-exports', own('no-inline-import')]) },
    { files: [...CLI_FILES, ...LOGGER_FILES], rules: off(['no-console']) },
    { files: STATUS_FILES, rules: off([own('no-raw-http-status')]) },
    { files: ['**/*.d.ts'], rules: off(['@typescript-eslint/no-explicit-any', 'max-lines']) },
    { files: CODE, rules: off(unusable) },
  ];
}

module.exports = { buildConfig };
