/** LB-SR: skill-routes.js - which skills own a file that is about to be written. */

const { test, describe } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const { skillsFor, ROUTED_SKILLS } = require('../skill-routes');

const SKILLS = path.join(__dirname, '..', '..', '..', 'skills');

const CASES = [
  ['a component', 'src/Cart.tsx', '', ['react-component', 'tdd']],
  ['a component with an effect', 'src/Cart.tsx', 'useEffect(() => {}, []);', ['react-component', 'tdd', 'useeffect-patterns']],
  ['a component with a form', 'src/Login.jsx', '<form onSubmit={save}>', ['interaction-design', 'react-component', 'tdd']],
  ['a custom hook', 'src/useCart.ts', '', ['react-component', 'tdd']],
  ['a story', 'src/Cart.stories.tsx', '', ['storybook-story']],
  ['a plain test', 'src/total.test.ts', 'expect(total()).toBe(1)', ['tdd']],
  ['a test that mocks', 'src/total.test.ts', "vi.mock('axios')", ['tdd', 'testing-patterns']],
  ['a controller', 'src/orders/order.controller.ts', '', ['api-design', 'js-backend-patterns', 'tdd']],
  ['a service', 'src/orders/order.service.ts', '', ['js-backend-patterns', 'tdd']],
  ['a repository', 'src/orders/order.repository.ts', '', ['database-patterns', 'js-backend-patterns', 'tdd']],
  ['a migration', 'prisma/migrations/1_init/migration.sql', '', ['database-patterns']],
  ['a stylesheet', 'src/cart.scss', '', ['styling-rtl', 'ui-taste']],
  ['a Dockerfile', 'Dockerfile', '', ['docker-patterns']],
  ['a workflow', '.github/workflows/ci.yml', '', ['cicd-patterns']],
  ['Terraform', 'infra/main.tf', '', ['terraform-patterns']],
  ['a shell script', 'scripts/deploy.sh', '', ['bash-patterns']],
  ['a call to an LLM', 'src/ask.ts', "import OpenAI from 'openai';", ['llm-integration', 'tdd']],
  ['code that signs tokens', 'src/session.ts', "import jwt from 'jsonwebtoken';", ['security-patterns', 'tdd']],
  ['a tool config', 'vite.config.ts', '', []],
  ['type declarations only', 'src/types.d.ts', '', []],
  ['a document', 'docs/plan.md', '', []],
];

describe('LB-SR skill routes', () => {
  for (const [name, file, text, expected] of CASES) {
    test(`${name} needs ${expected.join(', ') || 'no skill'}`, () => {
      assert.deepStrictEqual(skillsFor(file, text).sort(), expected);
    });
  }

  test('every routed skill exists', () => {
    const missing = ROUTED_SKILLS.filter(skill => !fs.existsSync(path.join(SKILLS, skill, 'SKILL.md')));
    assert.deepStrictEqual(missing, []);
  });
});
