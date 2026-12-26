const { describe, test } = require('node:test');
const { RuleTester } = require('eslint');
const tseslint = require('typescript-eslint');
const { rules } = require('../plugin');

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({
  languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
});

tester.run('no-narrating-comment', rules['no-narrating-comment'], {
  valid: [
    '// Per-project queries differ only by project; build the pipeline once.',
    '// This value is used to compute the total',
    '/* keeps the old value when the input is empty */ const a = 1;',
    '// A skipped test hides a test that no longer passes',
    '// Restore focus to the previously focused element',
  ],
  invalid: [
    { code: '// Build the match once instead of rebuilding it like before', errors: 1 },
    { code: '// previously this called the API twice', errors: 1 },
    { code: '/* no longer needed */ const a = 1;', errors: 1 },
    { code: '// we used to cache this here', errors: 1 },
    { code: '// timeout was 500ms', errors: 1 },
    { code: '// now returns the cached value', errors: 1 },
  ],
});

const tsTester = new RuleTester({
  languageOptions: { parser: tseslint.parser },
  plugins: { '@typescript-eslint': tseslint.plugin },
});

tsTester.run('no-disable-floating-promises', rules['no-disable-floating-promises'], {
  valid: ['// eslint-disable-next-line no-console\nfoo();'],
  invalid: [{ code: '// eslint-disable-next-line @typescript-eslint/no-floating-promises\nfoo();', errors: 1 }],
});

tester.run('no-barrel-index', rules['no-barrel-index'], {
  valid: [
    { code: "export * from './a';", filename: '/repo/src/feature/a.ts' },
    { code: "export * from './a';\nexport const b = 1;", filename: '/repo/src/feature/index.ts' },
  ],
  invalid: [
    { code: "export * from './a';\nexport { b } from './b';", filename: '/repo/src/feature/index.ts', errors: 1 },
  ],
});

tester.run('no-raw-http-status', rules['no-raw-http-status'], {
  valid: ['res.status(StatusCodes.NOT_FOUND);', 'res.status(HttpStatus.NOT_FOUND);', 'list.status(3);', 'if (response.status === StatusCodes.OK) {}', 'const job = { status: 404 };', 'const LIMITS = { MAX_ITEMS: 404 };'],
  invalid: [
    { code: 'res.status(404).json({});', errors: 1 },
    { code: 'res.sendStatus(500);', errors: 1 },
    { code: 'res.statusCode = 201;', errors: 1 },
    { code: 'if (response.status === 404) {}', errors: 1 },
    { code: "throw new HttpException('gone', 410);", errors: 1 },
    { code: "return NextResponse.json({ error: 'missing' }, { status: 404 });", errors: 1 },
    { code: 'return new Response(null, { status: 204 });', errors: 1 },
    { code: 'export const HTTP_STATUS = { NOT_FOUND: 404 } as const;', errors: [{ message: /one status module/ }] },
    { code: 'const NOT_FOUND = 404;', errors: 1 },
  ],
});

tester.run('no-random-key', rules['no-random-key'], {
  valid: ['items.map(item => <li key={item.id} />);'],
  invalid: [
    { code: 'items.map(item => <li key={uuid()} />);', errors: 1 },
    { code: 'items.map(item => <li key={crypto.randomUUID()} />);', errors: 1 },
    { code: 'items.map(item => <li key={Math.random()} />);', errors: 1 },
  ],
});

tester.run('no-inline-import', rules['no-inline-import'], {
  valid: [
    "const fs = require('fs');",
    "const rules = names.map(name => require(path.join(dir, name)));",
    "const Page = lazy(() => import('./Page'));",
    "const Page = React.lazy(() => import('./Page'));",
    "const routes = [{ path: '/', lazy: () => import('./Home') }];",
    "let optional; try { optional = require('optional'); } catch (error) { optional = null; }",
    "async function celebrate() { const { default: confetti } = await import('canvas-confetti'); confetti(); }",
    "const route = lazyRouteComponent(() => import('./Page'));",
  ],
  invalid: [{ code: "function load() { return require('./heavy'); }", errors: 1 }],
});

tester.run('max-class-lines', rules['max-class-lines'], {
  valid: ['class Small { a() {} }'],
  invalid: [{ code: `class Big {\n${'  a = 1;\n'.repeat(200)}}`, errors: 1 }],
});
