const { describe, test, after } = require('node:test');
const assert = require('node:assert/strict');
const { RuleTester } = require('eslint');
const tseslint = require('typescript-eslint');
const { rules } = require('../plugin');
const { lintCss } = require('../file-rules/css');

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({
  languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
});
const tsx = (code, extra = {}) => ({ code, filename: '/app/src/components/Card.tsx', ...extra });
const rulesOf = lines => lintCss(lines.join('\n')).map(problem => `${problem.line} ${problem.ruleId}`);

describe('styling-rtl: CSS', () => {
  test('flags shorthands and longhands that set left and right differently', () => {
    assert.deepEqual(rulesOf([
      '.a {',
      '  margin: 0 $gap-md 0 $gap-lg;',
      '  border-radius: $r 0 0 $r;',
      '  border-left-color: $line;',
      '  scroll-padding-right: $gap;',
      '}',
    ]), ['2 css/logical-properties', '3 css/logical-properties', '4 css/logical-properties', '5 css/logical-properties']);
  });

  test('names the logical replacement for a four-value shorthand', () => {
    const [problem] = lintCss('.a { padding: $a $b $c $d; }');
    assert.match(problem.message, /padding-block: \$a \$c; padding-inline: \$d \$b/);
  });

  test('allows mirror-symmetric shorthands and physical overrides inside an rtl context', () => {
    assert.deepEqual(rulesOf([
      '.a { margin: $x $y $x $y; padding: $a $b $c; border-radius: $r $r 0 0; border-radius: 50% / 10%; }',
      '[dir="rtl"] .a { margin-left: $x; }',
      '.b { &:dir(rtl) { text-align: right; } }',
      '.c { position: absolute; left: 0; right: 0; } .d { left: 50%; transform: translateX(-50%); }',
    ]), []);
  });

  test('flags a lone left offset and names inline-start for float', () => {
    assert.deepEqual(rulesOf(['.c { left: 0; } .d { right: 0; }']), ['1 css/logical-properties', '1 css/logical-properties']);
    assert.match(lintCss('.a { float: left; }')[0].message, /inline-start or inline-end/);
  });

  test('flags a raw font size, and allows tokens, relative units, and zero', () => {
    assert.deepEqual(rulesOf([
      '.a { font-size: 14px; }',
      '.b { font: 600 1.5rem/1.2 $family; }',
      '.c { font-size: 0; font-size: 0.9em; font-size: $t-body; font-size: var(--body); font-size: 85%; }',
      '$code-size: 13px;',
      '@mixin t-small { font-size: 12px; }',
      'h1, h2 { font-size: 24px; }',
    ]), ['1 css/no-raw-font-size', '2 css/no-raw-font-size']);
  });

  test('keeps data URLs, interpolation, and multi-line values intact', () => {
    assert.deepEqual(rulesOf([
      '.a { background: url("data:image/svg+xml;base64,AAA"); }',
      '.b-#{$name} { margin-inline: $x; }',
      '.c {',
      '  box-shadow:',
      '    0 1px $blur #000;',
      '}',
    ]), ['4 css/no-raw-color']);
  });
});

tester.run('logical-style-properties', rules['logical-style-properties'], {
  valid: [
    tsx('const s = { marginInlineStart: 8, textAlign: "start" };'),
    tsx('const s = { marginLeft: 0, marginRight: 0 };'),
    tsx('const s = { left: 0, alignRight: true };'),
  ],
  invalid: [
    tsx('const s = { paddingLeft: 8 };', { errors: [{ message: /paddingInlineStart/ }] }),
    tsx('const s = { borderRight: "1px solid" };', { errors: [{ message: /borderInlineEnd/ }] }),
    tsx('const s = { textAlign: "right" };', { errors: [{ message: /'start' or 'end'/ }] }),
    tsx('const s = { float: "left" };', { errors: [{ message: /inline-start/ }] }),
    tsx('const s = { marginLeft: 0, marginRight: 8 };', { errors: 2 }),
  ],
});

tester.run('styled-css', rules['styled-css'], {
  valid: [
    tsx('const A = styled.div`\n  margin-inline-start: ${({ theme }) => theme.gap};\n  color: ${p => p.color};\n`;'),
    tsx('const b = css`\n  ${mixin}\n  text-align: start;\n`;'),
    tsx('const c = html`<div style="margin-left: 8px"></div>`;'),
    tsx('const D = styled.div`\n  margin-left: 4px;\n`;', { filename: '/app/src/components/Card.stories.tsx' }),
    tsx('const E = styled.div`\n  transition: transform 150ms ease-out;\n`;\nconst g = createGlobalStyle`\n  @media (prefers-reduced-motion: reduce) { * { transition: none; } }\n`;'),
  ],
  invalid: [
    tsx('const A = styled.div`\n  color: red;\n  margin-left: ${gap};\n`;', { errors: [{ line: 3, message: /\[css\/logical-properties\].*margin-inline-start/ }] }),
    tsx('const L = styled.div`\n  max-height: ${({ $h }) =>\n    $h}px;\n  margin-left: $gap;\n`;', { errors: [{ line: 4, message: /logical/ }] }),
    tsx('const F = styled.div`\n  transition: transform 150ms ease-out;\n`;', { errors: [{ line: 2, message: /reduced-motion/ }] }),
    tsx('const B = styled(Button).attrs({})`\n  color: #fff;\n`;', { errors: [{ line: 2, message: /no-raw-color/ }] }),
    tsx('const g = createGlobalStyle`\n  ${reset}\n  body { padding: 0 8px 0 16px; }\n`;', { errors: [{ line: 3, message: /logical/ }, { line: 3, message: /px/ }] }),
  ],
});

describe('ui-taste: motion in CSS', () => {
  test('flags transition: all, an implicit all, and layout properties in motion', () => {
    assert.deepEqual(rulesOf([
      '.a { transition: all 0.2s; }',
      '.b { transition: 200ms ease-out; }',
      '.c { transition-property: all; }',
      '.d { transition: width 200ms ease-out, opacity 200ms; }',
      '@keyframes slide { from { left: 0; } to { margin-inline-start: $x; } }',
      '@media (prefers-reduced-motion: reduce) { .x { animation: none; } }',
    ]), ['1 css/no-transition-all', '2 css/no-transition-all', '3 css/no-transition-all', '4 css/animate-transform-opacity',
      '5 css/logical-properties', '5 css/animate-transform-opacity', '5 css/animate-transform-opacity']);
  });

  test('allows named compositor properties, a measured-height accordion, and tokens', () => {
    assert.deepEqual(rulesOf([
      '.a { transition: opacity 150ms var(--ease-out), transform 200ms var(--ease-out); }',
      '.b { transition: height 250ms ease-out; transition: none; transition: none !important; transition: none!important; transition: $panel-motion; transition: var(--fade); }',
      '@media (prefers-reduced-motion: reduce) { .a { transition: none; } }',
    ]), []);
  });

  test('flags ease-in and growing from nothing', () => {
    assert.deepEqual(rulesOf([
      '.a { transition: opacity 200ms ease-in; animation-timing-function: ease-in; }',
      '.b { transform: scale(0); } .c { scale: 0; }',
      '.d { transition: opacity 200ms ease-in-out; transform: scale(0.95) scaleX(0); }',
    ]), ['1 css/no-ease-in', '1 css/no-ease-in', '2 css/no-scale-zero', '2 css/no-scale-zero']);
  });

  test('flags movement in a file with no reduced-motion override, once', () => {
    const moving = ['@keyframes rise { from { transform: translateY(8px); } }', '.toast { animation: rise 200ms ease-out; }', '.chip { transition: transform 150ms ease-out; }'];
    assert.deepEqual(rulesOf(moving), ['1 css/reduced-motion']);
    assert.deepEqual(rulesOf([...moving, '@media (prefers-reduced-motion: reduce) { .toast { animation: none; } }']), []);
    assert.deepEqual(rulesOf(['.a { transition: opacity 150ms ease-out, color 150ms ease-out; }']), []);
  });

  test('flags reduced motion that zeroes the global duration tokens', () => {
    assert.deepEqual(rulesOf([
      '@media (prefers-reduced-motion: reduce) {',
      '  :root { --motion-duration-fast: 0ms; --brand: red; }',
      '  .drawer { --drawer-duration: 0ms; transition: none; }',
      '}',
    ]), ['2 css/no-root-motion-reset']);
  });
});

describe('ui-taste: AI-look tells in CSS', () => {
  test('flags gradient text, glows, blurred blobs, glass, and thick side stripes', () => {
    assert.deepEqual(rulesOf([
      '.a { background-clip: text; -webkit-background-clip: text; }',
      '.b { box-shadow: 0 0 24px var(--accent); text-shadow: 0 0 1rem $accent; }',
      '.c { filter: blur(80px); }',
      '.d { backdrop-filter: blur(12px) saturate(1.4); -webkit-backdrop-filter: blur($glass); }',
      '.e { border-inline-start: 4px solid $accent; border-inline-start-width: 3px; }',
    ]), ['1 css/no-gradient-text', '1 css/no-gradient-text', '2 css/no-glow', '2 css/no-glow', '3 css/no-blur-blob',
      '4 css/no-glass', '4 css/no-glass', '5 css/no-accent-stripe', '5 css/no-accent-stripe']);
  });

  test('allows focus rings, offset shadows, small blurs, hairline rules, and token widths', () => {
    assert.deepEqual(rulesOf([
      '.a:focus-visible { box-shadow: 0 0 0 2px $focus; }',
      '.b { box-shadow: 0 4px 12px $shadow, inset 0 0 0 1px $line; text-shadow: 0 0 2px $ink; }',
      '.c { filter: blur(4px) grayscale(1); background-clip: padding-box; }',
      '.d { border-inline-start: 2px solid $rule; border-inline-start: $stripe solid $rule; border: 4px solid $rule; }',
    ]), []);
  });

  test('flags a looping animation, and allows loaders', () => {
    assert.deepEqual(rulesOf([
      '.dot { animation: pulse 2s ease-out infinite; }',
      '.beam { animation-iteration-count: infinite; }',
      '.spinner { animation: turn 1s linear infinite; }',
      '.row { animation: skeleton-shimmer 1.2s linear infinite; }',
      '.toast { animation: rise 200ms ease-out; }',
      '@media (prefers-reduced-motion: reduce) { .dot, .beam, .spinner, .row { animation: none; } }',
    ]), ['1 css/no-looping-animation', '2 css/no-looping-animation']);
  });
});

describe('ui-taste: layers', () => {
  test('flags a large raw z-index and allows small local stacking and tokens', () => {
    assert.deepEqual(rulesOf(['.a { z-index: 9999; }', '.b { z-index: 1; z-index: $z-modal; z-index: var(--z-toast); z-index: -1; }']), ['1 css/no-z-index-literal']);
  });
});

describe('accessibility-patterns: focus outline in CSS', () => {
  test('flags a removed outline with no replacement', () => {
    assert.deepEqual(rulesOf([
      '.a:focus { outline: none; }',
      '.b { outline: 0; }',
      '.c:focus { outline: none; box-shadow: 0 0 0 2px $focus; }',
    ]), ['1 css/focus-outline', '2 css/focus-outline']);
    assert.deepEqual(rulesOf(['.d:focus { outline: none; }', '.d:focus-visible { outline: 2px solid $focus; }']), []);
  });
});

describe('design-system-patterns: native elements', () => {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const project = (name, dependencies) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dsp-'));
    fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ name, dependencies }));
    return path.join(root, 'src', 'components', 'Form.tsx');
  };
  const mantine = project('app', { '@mantine/core': '8.0.0', react: '19.0.0' });
  const mui = project('app', { '@mui/material': '6.0.0' });
  const plain = project('app', { react: '19.0.0' });
  const itself = project('@mantine/core', { react: '19.0.0' });
  const at = (filename, code, extra = {}) => ({ code, filename, ...extra });

  tester.run('prefer-design-system-component', rules['prefer-design-system-component'], {
    valid: [
      at(plain, 'const A = () => <button type="button">Save</button>;'),
      at(itself, 'const A = () => <button type="button">Save</button>;'),
      at(mantine, 'const A = () => <><Button>Save</Button><input type="hidden" name="id" /><input type="file" hidden /></>;'),
      at(mantine.replace('Form.tsx', 'Form.stories.tsx'), 'const A = () => <button type="button">Save</button>;'),
      at(mantine.replace('Form.tsx', '__test__/EditorMock.tsx'), 'const A = () => <textarea />;'),
    ],
    invalid: [
      at(mantine, 'const A = () => <button type="button">Save</button>;', { errors: [{ message: /<button>.*@mantine\/core.*Button/ }] }),
      at(mantine, 'const A = () => <><input type="checkbox" /><input /><select /><textarea /></>;', {
        errors: [{ message: /Checkbox/ }, { message: /TextInput/ }, { message: /Select/ }, { message: /Textarea/ }],
      }),
      at(mui, 'const A = () => <input type="number" />;', { errors: [{ message: /@mui\/material.*TextField/ }] }),
    ],
  });
});

tester.run('css-modules-for-components', rules['css-modules-for-components'], {
  valid: [
    tsx("import styles from './Card.module.scss';"),
    tsx("import 'react-toastify/dist/ReactToastify.css';"),
    { code: "import './index.css';", filename: '/app/src/main.tsx' },
    { code: "import './global.scss';", filename: '/app/src/UnitsApp.tsx' },
  ],
  invalid: [tsx("import './Card.scss';", { errors: [{ message: /Card\.module\.scss/ }] })],
});
