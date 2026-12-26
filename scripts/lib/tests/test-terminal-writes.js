/**
 * LB-TW: terminal-writes.js - which paths a shell command writes to.
 */

const { test, describe } = require('node:test');
const assert = require('node:assert');
const os = require('os');

const { writtenPaths } = require('../terminal-writes');

const HOME = os.homedir();

describe('LB-TW terminal-writes', () => {
  test('LB-TW-01 finds redirect targets, including fd redirects', () => {
    assert.deepStrictEqual(writtenPaths('grep x a.md 2>/dev/null > out.txt', '/w'), ['/dev/null', '/w/out.txt']);
  });

  test('LB-TW-02 resolves ~, $HOME and ${HOME}', () => {
    assert.deepStrictEqual(writtenPaths('rm ~/a $HOME/b ${HOME}/c', '/w'), [`${HOME}/a`, `${HOME}/b`, `${HOME}/c`]);
  });

  test('LB-TW-03 follows a cd before the write', () => {
    assert.deepStrictEqual(writtenPaths('cd /repo && touch notes.md', '/w'), ['/repo/notes.md']);
  });

  test('LB-TW-04 treats sed as a write only with an in-place flag; interpreter code that writes may write in its folder', () => {
    assert.deepStrictEqual(writtenPaths('sed -n 1p a.md', '/w'), []);
    assert.deepStrictEqual(writtenPaths("perl -e 'print 1' b.md", '/w'), []);
    assert.ok(writtenPaths("node -e \"require('fs').writeFileSync('x', '')\"", '/w').includes('/w'));
    assert.deepStrictEqual(writtenPaths("sed -i '' s/a/b/ a.md", '/w'), ['/w/s/a/b', '/w/a.md']);
  });

  test('LB-TW-04b finds a bare source or test file name that interpreter code writes after a cd', () => {
    const script = name => `cd /w/src && python3 - <<'EOF'\np='${name}'\nopen(p,'w').write('x')\nEOF`;
    for (const name of ['OrderList.test.tsx', 'app.ts', 'main.py', 'theme.scss', 'infra.tf', 'notes.md']) {
      assert.ok(writtenPaths(script(name), '/w').includes(`/w/src/${name}`), name);
    }
  });

  test('LB-TW-04c running a config script beside code that writes is not a write to that script', () => {
    const script = "python3 - <<'EOF'\nopen('src/a.ts','w').write('x')\nEOF\n";
    for (const runs of ['node ~/.claude/scripts/lint/cli.js src', 'npm test && node $HOME/.claude/scripts/lint/cli.js src | tail -3', '(npm test) & (node ~/.claude/scripts/lint/cli.js src > lint.log) & wait']) {
      assert.ok(!writtenPaths(script + runs, '/w').some(file => file.startsWith(`${HOME}/.claude`)), runs);
    }
    const writesIt = "python3 - <<'EOF'\nopen(expand('~/.claude/scripts/lint/cli.js'),'w').write('x')\nEOF\nnode ~/.claude/scripts/lint/cli.js";
    assert.ok(writtenPaths(writesIt, '/w').includes(`${HOME}/.claude/scripts/lint/cli.js`));
    const passesIt = "node ~/.claude/scripts/x.js\nnode -e \"require('fs').writeFileSync(process.argv[1], '')\" ~/.claude/CLAUDE.md";
    assert.ok(writtenPaths(passesIt, '/w').some(file => file.startsWith(`${HOME}/.claude`)));
  });

  test('LB-TW-04d code writes in the folder it runs in, not in a folder entered after it', () => {
    const script = folder => `cd ${folder}\npython3 - <<'EOF'\nopen('CLAUDE.md','w').write('x')\nEOF\ncd /w/other && git status`;
    const written = writtenPaths(script('/w/copy'), '/w');
    assert.ok(written.includes('/w/copy/CLAUDE.md'));
    assert.ok(!written.some(file => file.startsWith('/w/other')), written.join(' '));
    assert.ok(writtenPaths(script('~/.claude'), '/w').includes(`${HOME}/.claude/CLAUDE.md`));
  });

  test('LB-TW-04e a file the code only imports is not a file it writes', () => {
    const code = "node --input-type=module <<'EOF'\nimport { a } from './src/a.ts';\nconst b = await import('./src/b.ts');\nsocket.write('x');\nwriteFileSync('./src/c.ts', a);\nEOF";
    const written = writtenPaths(code, '/w');
    assert.ok(written.includes('/w/src/c.ts'));
    assert.deepStrictEqual(written.filter(file => /\/[ab]\.ts$/.test(file)), []);
  });

  test('LB-TW-05 sees through sudo, env assignments and pipes into tee', () => {
    assert.deepStrictEqual(writtenPaths('LANG=C sudo mv "a.md" c.md', '/w'), ['/w/a.md', '/w/c.md']);
    assert.deepStrictEqual(writtenPaths('printf x | tee -a log.txt', '/w'), ['/w/log.txt']);
  });

  test('LB-TW-06 returns nothing for read-only or empty commands', () => {
    assert.deepStrictEqual(writtenPaths('git status && npm test', '/w'), []);
    assert.deepStrictEqual(writtenPaths('', '/w'), []);
    assert.deepStrictEqual(writtenPaths(undefined, '/w'), []);
  });
});
