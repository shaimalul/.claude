const { describe, test } = require('node:test');
const { RuleTester } = require('eslint');
const tseslint = require('typescript-eslint');
const { rules } = require('../plugin');

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({ languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } } });

tester.run('upper-snake-constants', rules['upper-snake-constants'], {
  valid: [
    'const MAX_RETRY_ATTEMPTS = 3;',
    'const logger = createLogger();',
    'function f() { const count = 3; return count; }',
    "const { a } = obj;",
    "export const dynamic = 'force-dynamic';",
    'export const revalidate = 60;',
  ],
  invalid: [
    { code: 'const maxRetries = 3;', errors: 1 },
    { code: "export const apiBaseUrl = 'https://api.example.com';", errors: 1 },
  ],
});

tester.run('enum-conventions', rules['enum-conventions'], {
  valid: [
    "enum UserRole { SUPER_ADMIN = 'super-admin', VIEWER = 'viewer' }",
    'enum HttpStatusCode { OK = 200, NOT_FOUND = 404 }',
    "enum JobStatus { IN_PROGRESS = 'IN_PROGRESS' }",
    "enum MimeType { JSON = 'application/json' }",
    "enum CopyKey { HOME_TITLE = 'home.title' }",
  ],
  invalid: [
    { code: "enum userRole { ADMIN = 'admin' }", errors: 1 },
    { code: "enum UserRole { superAdmin = 'super-admin' }", errors: 1 },
    { code: "enum UserRole { SUPER_ADMIN = 'SuperAdmin' }", errors: 1 },
  ],
});

tester.run('no-interface-prefix', rules['no-interface-prefix'], {
  valid: ['interface User { id: string }', 'interface Item { id: string }', 'interface IFrameProps { src: string }', 'interface IPhoneLayout { notch: boolean }'],
  invalid: [{ code: 'interface IUser { id: string }', errors: 1 }],
});

tester.run('prefer-optional-syntax', rules['prefer-optional-syntax'], {
  valid: [
    'interface Props { versionId?: string }',
    'function load(id?: string) {}',
    'function pair(first: string | undefined, second: string) {}',
  ],
  invalid: [
    { code: 'interface Props { versionId: string | undefined }', errors: 1 },
    { code: 'function load(id: string | undefined) {}', errors: 1 },
  ],
});

tester.run('no-shadowing-react-event-import', rules['no-shadowing-react-event-import'], {
  valid: [
    "import type { KeyboardEvent as ReactKeyboardEvent } from 'react';",
    "import { useState } from 'react';",
    "import { ChangeEvent } from 'react';",
    "import type { MouseEvent } from 'react';",
  ],
  invalid: [{ code: "import { KeyboardEvent, useState } from 'react';", errors: 1 }],
});

tester.run('prefer-nullish-fallback', rules['prefer-nullish-fallback'], {
  valid: [
    'const t = config.timeout ?? 3000;',
    "const name = user.name || 'Guest';",
    'const ok = a || b;',
    'const n = parseInt(raw, 10) || 0;',
    'const avg = total / (count || 1);',
  ],
  invalid: [
    { code: 'const t = config.timeout || 3000;', errors: 1 },
    { code: 'const enabled = flags.beta || false;', errors: 1 },
  ],
});

tester.run('await-async-test-calls', rules['await-async-test-calls'], {
  valid: [
    "it('a', async () => { await screen.findByText('Hi'); });",
    "it('a', async () => { const user = userEvent.setup(); await user.click(button); });",
    "it('a', () => screen.findByText('Hi'));",
    "it('a', async () => { await waitFor(() => expect(x).toBe(1)); });",
    "it('a', async () => { await expect(screen.findByText('hi')).resolves.toBeVisible(); });",
    "it('a', () => { cy.findByRole('button').click(); });",
  ],
  invalid: [
    { code: "it('a', async () => { screen.findByText('Hi'); });", errors: 1 },
    { code: "it('a', async () => { const user = userEvent.setup(); user.click(button); });", errors: 1 },
    { code: "it('a', () => { waitFor(() => expect(x).toBe(1)); });", errors: 1 },
    { code: "it('a', () => { vi.waitFor(() => expect(x).toBe(1)); });", errors: 1 },
  ],
});

tester.run('prefer-user-event', rules['prefer-user-event'], {
  valid: ['fireEvent.scroll(window);', 'await user.click(button);', "fireEvent.change(screen.getByRole('slider'), { target: { value: 5 } });"],
  invalid: [{ code: 'fireEvent.click(button);', errors: 1 }, { code: "fireEvent.change(input, { target: { value: 'a' } });", errors: 1 }],
});
