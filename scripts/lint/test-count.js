/**
 * A test file the session edited must not lose tests unless the user asked
 * for it: count the test cases before and after.
 */

const fs = require('fs');
const path = require('path');
const { isTestFile } = require('./file-kinds');

const TEST_CASE = /(?:^|[\s;(])(?:it|test|specify)(?:\.(?:concurrent|each|failing|only|skip))*\s*\(|^\s*(?:async\s+)?def\s+test_|^func\s+Test/gm;
const ASKED_TO_REMOVE = /\b(?:remove|delete|drop|get rid of)\b[^.?!\n]*\btests?\b|\btests?\b[^.?!\n]*\b(?:remove|delete|drop)\b/i;

const countTests = text => (text.match(TEST_CASE) || []).length;

/** One problem per edited test file whose test count dropped */
function removedTests(files, baselineOf, lastUserText) {
  if (ASKED_TO_REMOVE.test(lastUserText)) return [];
  return files
    .filter(isTestFile)
    .flatMap(file => {
      const before = baselineOf(file);
      const after = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
      if (!before) return [];
      const [was, now] = [countTests(before), countTests(after)];
      if (now >= was) return [];
      const message = `${path.basename(file)} went from ${was} tests to ${now}. Never remove or skip an existing test unless the user asked for it; fix the code so it passes.`;
      return [{ file, line: 1, ruleId: 'removed-tests', message }];
    });
}

module.exports = { removedTests };
