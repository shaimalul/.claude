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

describe('testing-patterns', () => {
  tester.run('prefer-role-query', rules['prefer-role-query'], {
    valid: [
      "screen.getByTestId('drawer-content');",
      "screen.getByRole('button', { name: 'Save' });",
      "screen.getByTestId(`row-${id}`);",
      "screen.getByTestId('button-group-container');",
      "screen.queryByTestId('tooltip');",
      "screen.getByTestId('link-count');",
      "screen.getByTestId('feed-input-file');",
      "vi.mock('./Save', () => ({ Save: () => <div data-testid='save-button' /> }));\nscreen.getByTestId('save-button');",
    ],
    invalid: [
      { code: "screen.getByTestId('save-button');", errors: [{ message: /getByRole\('button'/ }] },
      { code: "within(form).getByTestId('submitBtn');", errors: [{ message: /getByRole\('button'/ }] },
      { code: "await screen.findByTestId('email-input');", errors: [{ message: /getByLabelText/ }] },
      { code: "screen.queryByTestId('terms_checkbox');", errors: [{ message: /getByRole\('checkbox'/ }] },
      { code: "screen.getAllByTestId('nav-link');", errors: [{ message: /getByRole\('link'/ }] },
      { code: "screen.getByTestId('input-element');", errors: [{ message: /getByLabelText/ }] },
      { code: "const Stub = () => <button data-testid='btn-primary' />;\nscreen.getByTestId('btn-primary');", errors: 1 },
    ],
  });

  tester.run('prefer-in-document', rules['prefer-in-document'], {
    valid: [
      "expect(screen.getByText('Saved')).toBeInTheDocument();",
      "expect(screen.queryByText('Error')).not.toBeInTheDocument();",
      "expect(screen.getAllByRole('row')).toHaveLength(3);",
      "expect(result).toBeTruthy();",
      "expect(screen.getByRole('button')).toBeDisabled();",
    ],
    invalid: [
      { code: "expect(screen.getByText('Saved')).toBeTruthy();", errors: [{ message: /toBeInTheDocument\(\)/ }] },
      { code: "expect(screen.queryByText('Error')).toBeNull();", errors: [{ message: /not\.toBeInTheDocument\(\)/ }] },
      { code: "expect(screen.queryByRole('alert')).not.toBeNull();", errors: [{ message: /\.toBeInTheDocument\(\)/ }] },
      { code: "expect(await screen.findByText('Done')).toBeDefined();", errors: 1 },
      { code: "expect(within(row).queryByText('x')).toBeFalsy();", errors: [{ message: /not\.toBeInTheDocument/ }] },
    ],
  });

  tester.run('prefer-find-by', rules['prefer-find-by'], {
    valid: [
      "await screen.findByText('Saved');",
      "await waitFor(() => expect(onSave).toHaveBeenCalled());",
      "await waitFor(() => expect(screen.getByRole('button')).toBeEnabled());",
      "await waitFor(() => { expect(screen.getByText('a')).toBeInTheDocument(); expect(spy).toHaveBeenCalled(); });",
      "await waitFor(() => expect(screen.queryByText('x')).not.toBeInTheDocument());",
    ],
    invalid: [
      { code: "await waitFor(() => expect(screen.getByText('Saved')).toBeInTheDocument());", errors: [{ message: /findByText/ }] },
      { code: "await waitFor(() => { expect(screen.getByRole('alert')).toBeInTheDocument(); });", errors: [{ message: /findByRole/ }] },
      { code: "await waitFor(() => screen.getByText('Saved'));", errors: 1 },
      { code: "await waitFor(async () => { await screen.findByText('x'); });", errors: [{ message: /already waits/ }] },
    ],
  });

  tester.run('no-sleep-in-test', rules['no-sleep-in-test'], {
    valid: [
      'await new Promise(process.nextTick);',
      'await new Promise((resolve) => setTimeout(resolve, 0));',
      "cy.wait('@getUsers');",
      'vi.advanceTimersByTime(1000);',
      'await act(() => vi.runAllTimersAsync());',
      'load.mockImplementation(() => new Promise((resolve) => setTimeout(resolve, 100)));',
      'const id = wait(300);',
      "server.use(http.post('/x', async () => { await delay(50); return HttpResponse.json({}); }));",
      'while (!fs.existsSync(marker) && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 100));',
      'do { await sleep(50); } while (!done() && Date.now() < deadline);',
    ],
    invalid: [
      { code: 'await new Promise((resolve) => setTimeout(resolve, 500));', errors: 1 },
      { code: 'await new Promise(r => { setTimeout(r, delay); });', errors: 1 },
      { code: 'await page.waitForTimeout(2000);', errors: 1 },
      { code: 'for (const item of items) { click(item); await sleep(200); }', errors: 1 },
      { code: 'cy.wait(1000);', errors: 1 },
      { code: 'await sleep(300);', errors: 1 },
    ],
  });

  tester.run('no-fetch-mock', rules['no-fetch-mock'], {
    valid: [
      "server.use(http.get('/api/users', () => HttpResponse.json([])));",
      "vi.spyOn(window, 'open');",
      'const fetch = vi.fn();',
      "vi.stubGlobal('ResizeObserver', Observer);",
      'const originalFetch = global.fetch;\nafterEach(() => { global.fetch = originalFetch; });',
      'const nativeFetch = globalThis.fetch;\nglobalThis.fetch = (input, init) => nativeFetch(new URL(input, origin), init);',
    ],
    invalid: [
      { code: 'global.fetch = vi.fn();', errors: [{ message: /MSW/ }] },
      { code: 'const nativeFetch = globalThis.fetch;\nglobalThis.fetch = async () => ({ ok: true, json: async () => ({}) });', errors: 1 },
      { code: 'globalThis.fetch = jest.fn().mockResolvedValue({ json: () => ({}) });', errors: 1 },
      { code: "vi.stubGlobal('fetch', vi.fn());", errors: 1 },
      { code: "vi.spyOn(window, 'fetch').mockResolvedValue(response);", errors: 1 },
      { code: "jest.spyOn(global, 'fetch');", errors: 1 },
    ],
  });

  tester.run('descriptive-test-name', rules['descriptive-test-name'], {
    valid: [
      "it('shows an error when the save fails', () => { expect(1).toBe(1); });",
      "test('renders the empty state when there are no rows', () => {});",
      "it(name, () => {});",
      "describe('works', () => {});",
    ],
    invalid: [
      { code: "it('works', () => {});", errors: 1 },
      { code: "test('test 1', () => {});", errors: 1 },
      { code: "it('should work', () => {});", errors: 1 },
      { code: "it('renders correctly', () => {});", errors: 1 },
      { code: "it('renders without crashing', () => {});", errors: 1 },
      { code: 'it(`test`, () => {});', errors: 1 },
    ],
  });

  tester.run('no-conditional-expect', rules['no-conditional-expect'], {
    valid: [
      "it('lists', () => { for (const row of rows) expect(row).toBeVisible(); });",
      "it('throws', () => { expect(() => run()).toThrow('bad'); });",
      "it('rejects', async () => { await expect(load()).rejects.toThrow('bad'); });",
      'if (isCi) { expect.extend(matchers); }',
      "it('maps', () => { const check = (x) => expect(x).toBe(1); check(1); });",
    ],
    invalid: [
      { code: "it('shows', () => { if (open) { expect(dialog).toBeVisible(); } });", errors: 1 },
      { code: "it('fails', async () => { try { await load(); } catch (e) { expect(e.message).toBe('bad'); } });", errors: 1 },
      { code: "it('x', () => { open ? expect(a).toBe(1) : expect(a).toBe(2); });", errors: 2 },
      { code: "it('x', async () => { await load().catch((e) => expect(e).toBeDefined()); });", errors: 1 },
      { code: "it.each(cases)('x %s', (c) => { switch (c) { case 1: expect(c).toBe(1); } });", errors: 1 },
    ],
  });

  tester.run('no-shared-test-state', rules['no-shared-test-state'], {
    valid: [
      "let user; beforeEach(() => { user = setup(); }); it('a', () => { user = other(); }); it('b', () => { use(user); });",
      "let id; it('a', () => { id = 1; use(id); }); it('b', () => { id = 2; use(id); });",
      "it('a', () => { let x = 1; x += 1; expect(x).toBe(2); });",
      "describe('d', () => { let count = 0; it('a', () => { count = 1; expect(count).toBe(1); }); });",
    ],
    invalid: [
      {
        code: "let created; it('creates', () => { created = make(); expect(created).toBeDefined(); }); it('reads', () => { expect(created.id).toBe(1); });",
        errors: [{ message: /'created'/ }],
      },
      {
        code: "describe('cart', () => { let total = 0; test('adds', () => { total += 5; }); test('shows', () => { expect(total).toBe(5); }); });",
        errors: 1,
      },
    ],
  });

  tester.run('no-unnecessary-act', rules['no-unnecessary-act'], {
    valid: [
      'act(() => { vi.advanceTimersByTime(500); });',
      'await act(async () => { store.dispatch(load()); });',
      "act(() => result.current.toggle());",
      'render(<Cart />);',
    ],
    invalid: [
      { code: 'act(() => { render(<Cart />); });', errors: [{ message: /already wraps/ }] },
      { code: 'await act(async () => { await user.click(button); });', errors: 1 },
      { code: 'act(() => fireEvent.click(button));', errors: 1 },
      { code: "await act(() => userEvent.type(input, 'a'));", errors: 1 },
    ],
  });

  tester.run('no-snapshot-only-test', rules['no-snapshot-only-test'], {
    valid: [
      "it('shows', () => { const { container } = render(<A />); expect(screen.getByText('a')).toBeVisible(); expect(container).toMatchSnapshot(); });",
      "it('formats', () => { expect(format(1)).toBe('1'); });",
    ],
    invalid: [
      { code: "it('renders', () => { const { container } = render(<A />); expect(container).toMatchSnapshot(); });", errors: 1 },
      { code: "test('tree', () => { expect(render(<A />).asFragment()).toMatchInlineSnapshot(); });", errors: 1 },
    ],
  });
});
