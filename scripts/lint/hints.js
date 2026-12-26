/**
 * What to do instead, for each built-in ESLint rule the config turns on. The
 * plugin's own rules carry their fix in their message.
 */

const HINTS = {
  'no-restricted-exports': 'Use a named export: `export function Name` / `export const Name`. For React.lazy: `lazy(() => import(\'./X\').then(m => ({ default: m.X })))`.',
  '@typescript-eslint/consistent-type-assertions': 'Narrow with a type guard (`if (isUser(x))`) or the schema parser the project already uses instead of `as`. Never add a package just for this.',
  '@typescript-eslint/no-explicit-any': 'Give it a real type, or `unknown` narrowed by a type guard.',
  '@typescript-eslint/no-non-null-assertion': 'Replace `!` with an early guard: `if (!value) throw new Error(\'value is required\')`, then use the narrowed value.',
  'no-console': 'Log through the project logger. No logger yet? Add one logger module (src/utils/logger.ts), the only file allowed to call console. console.warn/console.error are for real errors only, never for events or analytics.',
  'no-nested-ternary': 'Name the branches (`const label = ...`), or use a lookup object or early returns.',
  'no-empty': 'Never swallow an error: log it (console.error or the logger) and rethrow or return a fallback.',
  'no-param-reassign': 'Do not mutate inputs: return a new object (`{ ...user, name }`).',
  'max-depth': 'Flatten with early returns, or extract the inner block into a helper.',
  'max-lines': 'Split the file into smaller modules, one responsibility each.',
  'react-hooks/rules-of-hooks': 'Call hooks at the top level of a component or custom hook, never inside a condition, loop, or nested function.',
  'react-hooks/exhaustive-deps': 'List every value the effect reads in its dependency array; for a value that must not retrigger it, move it into the effect or use a ref.',
  parse: 'The file does not parse; fix the syntax.',
};

const withHint = problem => (HINTS[problem.ruleId] ? { ...problem, message: `${problem.message} ${HINTS[problem.ruleId]}` } : problem);

module.exports = { withHint };
