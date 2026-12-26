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

tester.run('no-library-mock', rules['no-library-mock'], {
  valid: [
    "vi.mock('./__mocks__/server');",
    "vi.mock('node:fs');",
    "jest.mock('fs/promises');",
    "vi.mock('../services/user');",
    "vi.mock('next/navigation');",
    "vi.mock('server-only');",
  ],
  invalid: [
    { code: "vi.mock('axios');", errors: 1 },
    { code: "jest.mock('@prisma/client', () => ({}));", errors: 1 },
    { code: "vi.doMock('ioredis');", errors: 1 },
  ],
});

tester.run('no-internal-mock', rules['no-internal-mock'], {
  valid: [
    "vi.mock('axios');",
    "vi.mock('../test-utils/render');",
    "vi.mock('./fixtures/data');",
    "vi.mock('../context/ThemeProvider');",
  ],
  invalid: [
    { code: "vi.mock('../services/user');", errors: 1 },
    { code: "jest.mock('@/repositories/orders');", errors: 1 },
    { code: "vi.mock('./utils/format');", errors: 1 },
  ],
});

tester.run('no-internal-spy', rules['no-internal-spy'], {
  valid: [
    "vi.spyOn(console, 'error');",
    "vi.spyOn(window.location, 'assign');",
    "jest.spyOn(Storage.prototype, 'setItem');",
    "vi.spyOn(Date, 'now');",
    "import os from 'node:os';\nvi.spyOn(os, 'homedir');",
    "import fs from 'fs';\nvi.spyOn(fs, 'readFileSync');",
    "vi.spyOn(HTMLMediaElement.prototype, 'play');",
    "vi.spyOn(Intl.DateTimeFormat.prototype, 'format');",
    "vi.spyOn(Math, 'random');",
  ],
  invalid: [
    { code: "import { userService } from '../services/user';\nvi.spyOn(userService, 'load');", errors: 1 },
    { code: "import axios from 'axios';\njest.spyOn(axios, 'get');", errors: 1 },
    { code: "import { prisma } from '../db';\nvi.spyOn(prisma.user, 'findMany');", errors: 1 },
    { code: "const service = new UserService();\nvi.spyOn(service, 'load');", errors: 1 },
    { code: "vi.spyOn(Array.prototype, 'reduce');", errors: 1 },
    { code: "jest.spyOn(JSON, 'parse');", errors: 1 },
  ],
});

tester.run('no-focused-or-skipped-test', rules['no-focused-or-skipped-test'], {
  valid: [
    "it('works', () => {});",
    "test.todo('later');",
    "it.skipIf(isCi)('local only', () => {});",
    "test.skip(browserName === 'webkit', 'no support yet');",
    "test('runs', () => { test.skip(); });",
    "it('runs', (context) => { context.skip(); });",
  ],
  invalid: [
    { code: "it.only('works', () => {});", errors: 1 },
    { code: "describe.skip('suite', () => {});", errors: 1 },
    { code: "test.concurrent.only('works', () => {});", errors: 1 },
    { code: "xit('works', () => {});", errors: 1 },
    { code: "fdescribe('suite', () => {});", errors: 1 },
  ],
});

tester.run('no-assertion-free-test', rules['no-assertion-free-test'], {
  valid: [
    "it('shows the name', () => { render(<User />); expect(screen.getByText('Ann')).toBeVisible(); });",
    "it('finds it', () => { render(<User />); screen.getByRole('button'); });",
    "test('posts', async () => { await request(app).post('/x').expect(201); });",
    "test('adds', () => { assert.equal(add(1, 2), 3); });",
    "it('visits', () => { cy.visit('/'); cy.get('h1').should('be.visible'); });",
    "it('checks', () => { expectValidUser(build()); });",
    "it('hides the password', () => { const result = run(); expect(result).not.toContain('pw'); });",
  ],
  invalid: [
    { code: "it('renders', () => { render(<User />); });", errors: 1 },
    { code: "it('renders', () => { const { container } = render(<User />); expect(container).toBeTruthy(); });", errors: 1 },
    { code: "test('runs', async () => { await run(); });", errors: 1 },
  ],
});
