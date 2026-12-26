#!/usr/bin/env node
/**
 * Lint the files a session edited, in a process of its own: the hooks start
 * it only when there is a file to lint, so a tool call that edits nothing
 * never loads ESLint, and a missing dependency shows up as this process failing.
 *
 * stdin: { "sessionId": "...", "files": ["/abs/path", ...] }   stdout: { "problems": [...] }
 */

const { sessionProblems } = require('./session-check');

async function main() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const { sessionId, files } = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  const problems = (await Promise.all(files.map(file => sessionProblems(sessionId, file)))).flat();
  process.stdout.write(JSON.stringify({ problems }));
}

main().catch(error => {
  console.error(error.stack || error.message);
  process.exitCode = 1;
});
