/**
 * A fake `gh` for review script tests: answers the exact reads start-review.sh makes
 * for acme/shop#7 from fixed data, so GitHub mode runs with no network.
 */

const fs = require('fs');
const path = require('path');

const PR = {
  title: 'feat: cart total',
  body: 'Adds the cart total.',
  state: 'open',
  user: { login: 'dana' },
  head: { ref: 'feat/cart', sha: 'headsha1' },
  base: { ref: 'main', sha: 'basesha1' },
};
const FILES = [{ filename: 'src/cart.ts', status: 'added' }];
const DIFF = [
  'diff --git a/src/cart.ts b/src/cart.ts',
  'new file mode 100644',
  '--- /dev/null',
  '+++ b/src/cart.ts',
  '@@ -0,0 +1 @@',
  '+const total = 1;',
  '',
].join('\n');
const THREAD = {
  id: 't1',
  is_resolved: false,
  is_outdated: false,
  comments: [{ author: 'lint-bot', body: 'prefer const', path: 'src/cart.ts', line: 1, original_line: 1, created_at: '2026-01-01', html_url: 'u' }],
};

/** Writes the fake into <root>/fake-bin and returns that folder, for the front of PATH */
function writeFakeGh(root, { fail = false } = {}) {
  const bin = path.join(root, 'fake-bin');
  const data = path.join(root, 'fake-gh-data');
  fs.mkdirSync(bin, { recursive: true });
  fs.mkdirSync(data, { recursive: true });
  fs.writeFileSync(path.join(data, 'pr.json'), JSON.stringify(PR));
  fs.writeFileSync(path.join(data, 'files.json'), JSON.stringify(FILES));
  fs.writeFileSync(path.join(data, 'pr.diff'), DIFF);
  fs.writeFileSync(path.join(data, 'thread.json'), JSON.stringify(THREAD));
  const script = `#!/usr/bin/env bash
D="${data}"
${fail ? 'echo "gh: Not Found (HTTP 404)" >&2; exit 1' : ''}
args="$*"
case "$args" in
  *"pr diff 7 --repo acme/shop"*) cat "$D/pr.diff" ;;
  *graphql*) cat "$D/thread.json"; echo ;;
  *"repos/acme/shop/pulls/7/commits"*) echo "abc1234 feat: cart" ;;
  *"repos/acme/shop/pulls/7/files"*) cat "$D/files.json" ;;
  *"repos/acme/shop/issues/7/comments"*) echo "[]" ;;
  *"repos/acme/shop/contents/src/cart.ts?ref=headsha1"*) printf 'const total = 1;\\n' ;;
  *"repos/acme/shop/pulls/7"*) cat "$D/pr.json" ;;
  *) echo "fake gh: unexpected call: $args" >&2; exit 1 ;;
esac
`;
  fs.writeFileSync(path.join(bin, 'gh'), script, { mode: 0o755 });
  return bin;
}

module.exports = { writeFakeGh };
