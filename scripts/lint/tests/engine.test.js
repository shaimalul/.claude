const { describe, test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { lintText } = require('../engine');
const { addedProblems } = require('../baseline');

const rulesOf = problems => problems.map(problem => problem.ruleId);
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'lint-engine-'));
after(() => fs.rmSync(TMP, { recursive: true, force: true }));

/** A project folder with its own package.json, so globs match from its root */
function makeProject(relative, manifest = {}) {
  const root = path.join(TMP, relative);
  fs.mkdirSync(root, { recursive: true });
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify(manifest));
  return file => path.join(root, file);
}
const project = makeProject('app');
const config = file => path.join(os.homedir(), '.claude', file);

describe('lintText applies the coding rules with built-in exceptions', () => {
  test('flags the coding bans in production code, each with a fix', async () => {
    const problems = await lintText(project('src/user.ts'), 'export default function load(user: any) { console.log(user as User); }\n');
    assert.deepEqual(rulesOf(problems).sort(), [
      '@typescript-eslint/consistent-type-assertions', '@typescript-eslint/no-explicit-any', 'no-console', 'no-restricted-exports',
    ]);
    assert.match(problems.find(problem => problem.ruleId === 'no-restricted-exports').message, /named export/);
  });

  test('allows a default export where the framework needs one', async () => {
    assert.deepEqual(await lintText(project('vite.config.ts'), 'export default { plugins: [] };\n'), []);
    assert.deepEqual(await lintText(project('app/users/page.tsx'), 'export default function Page() { return null; }\n'), []);
  });

  test('lets tests cast and use any, but applies the test rules', async () => {
    const problems = await lintText(project('src/user.test.ts'), "vi.mock('axios');\nit('loads', () => { expect(load({} as any)).toBe(1); });\n");
    assert.deepEqual(rulesOf(problems), ['claude-rules/no-library-mock']);
  });

  test('asks for a jest-dom matcher only in a project that has jest-dom, its own or at the monorepo root', async () => {
    const code = "it('saves', () => { expect(screen.queryByText('Error')).toBeNull(); });\n";
    const rulesIn = async file => rulesOf(await lintText(file('src/Save.test.tsx'), code));
    makeProject('mono', { devDependencies: { '@testing-library/jest-dom': '6.0.0' } });
    assert.deepEqual(await rulesIn(makeProject('plain')), []);
    assert.deepEqual(await rulesIn(makeProject('with-jest-dom', { devDependencies: { '@testing-library/jest-dom': '6.0.0' } })), ['claude-rules/prefer-in-document']);
    assert.deepEqual(await rulesIn(makeProject('mono/packages/web')), ['claude-rules/prefer-in-document']);
  });

  test('ignores inline disable comments', async () => {
    const problems = await lintText(project('src/a.ts'), '// eslint-disable-next-line no-console\nconsole.log(1);\n');
    assert.ok(rulesOf(problems).includes('no-console'));
  });

  test('gives tests and stories the relief they need', async () => {
    const testCode = "import * as users from '../services/users';\nbeforeEach(() => { localStorage.setItem('t', 'x'); });\nit('a', () => { expect(users).toBeDefined(); });\n";
    assert.deepEqual(await lintText(project('src/components/A.test.tsx'), testCode), []);
    const story = 'export const Primary = () => <Button />;\nexport const Secondary = () => <Button />;\n';
    assert.deepEqual(await lintText(project('src/components/Button.stories.tsx'), story), []);
  });

  test('allows console output in a command-line script', async () => {
    assert.deepEqual(await lintText(project('scripts/report.js'), 'console.log(1);\n'), []);
  });

  test('allows console only in the one logger module, and points there when it is missing', async () => {
    assert.deepEqual(await lintText(project('src/utils/logger.ts'), "export const logEvent = (name: string) => console.info(name);\n"), []);
    const problems = await lintText(project('src/components/Card.tsx'), "console.info('discount_shown');\n");
    assert.match(problems[0].message, /logger module/);
    assert.match(problems[0].message, /never for events/);
  });

  test('lints a published package.json with the npm package rules, and leaves an app manifest alone', async () => {
    const library = JSON.stringify({ name: '@acme/logger', main: 'dist/index.js', types: 'dist/index.d.ts' }, null, 2);
    assert.deepEqual(rulesOf(await lintText(project('package.json'), library)).sort(), ['package-json/exports-map', 'package-json/files']);
    assert.deepEqual(await lintText(project('package.json'), JSON.stringify({ name: 'app', private: true })), []);
  });

  test('flags two libraries for one job in any package.json, app or library', async () => {
    const app = JSON.stringify({ name: 'app', private: true, dependencies: { moment: '2.30.1', dayjs: '1.11.23' } }, null, 2);
    assert.deepEqual(rulesOf(await lintText(project('package.json'), app)), ['package-json/competing-libs']);
  });

  test('lets an end-to-end spec assert through page objects, and still flags fixed sleeps there', async () => {
    const spec = "it('navigates', async () => {\n  await NavigationBar.openPages();\n});\n";
    assert.deepEqual(await lintText(project('e2e/specs/nav.spec.ts'), spec), []);
    assert.deepEqual(rulesOf(await lintText(project('src/nav.test.ts'), spec)), ['claude-rules/no-assertion-free-test']);
    const sleeping = "it('saves', () => {\n  cy.visit('/');\n  cy.wait(500);\n  cy.contains('Saved').should('be.visible');\n});\n";
    assert.deepEqual(rulesOf(await lintText(project('cypress/e2e/save.cy.ts'), sleeping)), ['claude-rules/no-sleep-in-test']);
  });

  test('allows raw status numbers only in the one status module', async () => {
    const statuses = 'export const HTTP_STATUS = { NOT_FOUND: 404 } as const;\n';
    assert.deepEqual(await lintText(project('src/constants/httpStatus.ts'), statuses), []);
    assert.deepEqual(rulesOf(await lintText(project('src/services/apiClient.ts'), statuses)), ['claude-rules/no-raw-http-status']);
  });

  test('points a type assertion to the parser the project already has, not a new package', async () => {
    const [problem] = await lintText(project('src/a.ts'), 'export const read = (body: unknown) => body as string;\n');
    assert.doesNotMatch(problem.message, /zod/);
  });

  test('lints no file it does not own', async () => {
    assert.deepEqual(await lintText(project('node_modules/x/index.js'), 'export default 1;\n'), []);
    assert.deepEqual(await lintText(project('docs/notes.md'), '* **x**\n'), []);
  });

  test('matches exception globs from the project root, not from folders above it', async () => {
    const inTests = makeProject('tests/shop');
    const inBuild = makeProject('build/shop');
    assert.deepEqual(rulesOf(await lintText(inTests('src/a.ts'), 'console.log(1);\n')), ['no-console']);
    assert.deepEqual(rulesOf(await lintText(inBuild('src/a.ts'), 'console.log(1);\n')), ['no-console']);
  });

  test('allows mutating a reduce accumulator and an error object', async () => {
    const code = 'export const byId = (items: Item[]) => items.reduce((map, item) => { map[item.id] = item; return map; }, {});\n' +
      'export function tag(err: AppError) { err.handled = true; }\n';
    assert.deepEqual(await lintText(project('src/a.ts'), code), []);
  });

  test('checks the rules of hooks and effect dependencies', async () => {
    const code = [
      'export function useLabel(id: string, enabled: boolean) {',
      '  if (enabled) { useMemo(() => id, [id]); }',
      '  useEffect(() => { document.title = id; }, []);',
      '}',
    ].join('\n');
    const rules = rulesOf(await lintText(project('src/useLabel.ts'), code)).sort();
    assert.deepEqual(rules, ['react-hooks/exhaustive-deps', 'react-hooks/rules-of-hooks']);
  });

  test('applies the Markdown rules to agent-read files of the config repo', async () => {
    const problems = await lintText(config('rules/x.md'), '# T\n\n### Deep\n\n```\ncode\n```\n\nSection\n-------\n\ntext\n\n---\n');
    assert.deepEqual(rulesOf(problems).sort(), ['md/atx-heading', 'md/fence-language', 'md/heading-depth']);
  });
});

describe('addedProblems reports only what an edit added', () => {
  test('a problem that was already there is not new, even when its line moved', async () => {
    const before = 'console.log(1);\n';
    const after = 'run();\nconsole.log(1);\n';
    const file = project('src/a.ts');
    const added = addedProblems(await lintText(file, before), before, await lintText(file, after), after);
    assert.deepEqual(added, []);
  });

  test('a second copy of an existing problem is new', async () => {
    const before = 'console.log(1);\n';
    const after = 'console.log(1);\nconsole.log(1);\n';
    const file = project('src/a.ts');
    const added = addedProblems(await lintText(file, before), before, await lintText(file, after), after);
    assert.deepEqual(rulesOf(added), ['no-console']);
  });

  test('a function that was already too long is new only when it grew', async () => {
    const body = count => `function big() {\n${'  step();\n'.repeat(count)}}\n`;
    const file = project('src/a.ts');
    const lint = text => lintText(file, text);
    assert.deepEqual(addedProblems(await lint(body(40)), body(40), await lint(body(40)), body(40)), []);
    assert.deepEqual(rulesOf(addedProblems(await lint(body(40)), body(40), await lint(body(45)), body(45))), ['claude-rules/max-function-lines']);
  });

  test('every problem of a new file is new', async () => {
    const after = 'console.log(1);\n';
    assert.deepEqual(rulesOf(addedProblems(null, '', await lintText(project('src/a.ts'), after), after)), ['no-console']);
  });
});

describe('cli.js --changed', () => {
  const CLI = path.join(__dirname, '..', 'cli.js');

  test('in a repo with no commits yet, every file is new', () => {
    const file = makeProject('fresh');
    fs.writeFileSync(file('a.js'), 'console.log(1);\n');
    spawnSync('git', ['init', '-q'], { cwd: path.dirname(file('a.js')) });
    spawnSync('git', ['add', 'a.js'], { cwd: path.dirname(file('a.js')) });
    const result = spawnSync('node', [CLI, '--changed'], { cwd: path.dirname(file('a.js')), encoding: 'utf8' });
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stdout, /a\.js:1 no-console/);
  });

  test('refuses a base that is not a revision', () => {
    const result = spawnSync('node', [CLI, '--changed=nope'], { cwd: path.dirname(makeProject('fresh')('a.js')), encoding: 'utf8' });
    assert.equal(result.status, 2);
    assert.match(result.stderr, /not a git revision/);
  });
});
