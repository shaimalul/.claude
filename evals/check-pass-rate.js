// Fails CI when evals regress: the pass rate drops below the floor, or every case of one
// skill (cases sharing a system file, at least two of them) fails. Single samples are noisy
// (one run has scored from 55% to 90%), so CI re-runs the failed cases once and a case passes
// when either run passed it; the floor applies to that.
// Usage: node evals/check-pass-rate.js <results.json> [retry.json] [floor, default EVAL_MIN_PASS_RATE or 0.75]
const fs = require('node:fs');

const [file, ...rest] = process.argv.slice(2);
const retryFile = rest.find(arg => arg.endsWith('.json'));
const floor = Number(rest.find(arg => !arg.endsWith('.json')) ?? process.env.EVAL_MIN_PASS_RATE ?? 0.75);
const read = path => JSON.parse(fs.readFileSync(path, 'utf8')).results?.results ?? [];
const report = line => process.stdout.write(`${line}\n`);
const results = read(file);
if (results.length === 0) {
  console.error(`No eval results in ${file}.`);
  process.exit(1);
}
const retried = new Set(retryFile && fs.existsSync(retryFile) ? read(retryFile).filter(result => result.success).map(result => result.testCase?.description) : []);
const passedCase = result => result.success || retried.has(result.testCase?.description);

const passed = results.filter(passedCase).length;
const rate = passed / results.length;
report(`Evals: ${passed}/${results.length} passed (${Math.round(rate * 100)}%), floor ${Math.round(floor * 100)}%${retried.size ? `, ${retried.size} on retry` : ''}.`);
results.filter(result => !passedCase(result)).forEach(result => report(`  failed: ${result.testCase?.description}`));

const bySkill = new Map();
for (const result of results) {
  const skill = String(result.testCase?.vars?.system ?? result.vars?.system ?? 'none').slice(0, 120);
  bySkill.set(skill, [...(bySkill.get(skill) ?? []), passedCase(result)]);
}
const brokenSkills = [...bySkill].filter(([, outcomes]) => outcomes.length >= 2 && !outcomes.some(Boolean)).map(([skill]) => skill);
brokenSkills.forEach(skill => report(`  every case failed for: ${skill}`));

process.exit(rate >= floor && brokenSkills.length === 0 ? 0 : 1);
