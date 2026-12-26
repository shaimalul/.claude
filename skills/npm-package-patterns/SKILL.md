---
name: npm-package-patterns
description: NPM package judgment for the public surface, subpath exports, peer dependency ranges, the modules public types name, and JSDoc. Use when configuring NPM package exports, subpath exports, or documenting packages with JSDoc.
user-invocable: false
---

# NPM Package Patterns

Enforced by checks: `claude-rules/no-export-all` (`export *`; list the names), `claude-rules/no-barrel-index`, the `package-json/*` file rules in `scripts/lint/file-rules/package-json.js` (an exports map, `types` first in each condition, a `files` allowlist, `sideEffects` for ESM packages), and `scripts/lint/dts-deps.js`, which lists modules the emitted `.d.ts` files name that `package.json` does not declare. `edit-content-guard.js` blocks `npm publish` while one is undeclared.

What follows needs judgment.

## Public surface

- Export only what consumers need; everything else stays reachable only inside the package. Every name added to the entry is a promise
- Turn on `"verbatimModuleSyntax": true` in the package's tsconfig, so the compiler requires `export type` for type-only names
- Add a subpath export (`"./user"`) per domain a consumer may want alone, so it loads without the rest. Do not add one per file

## Dependencies the types name

- When `dts-deps.js` reports a module, declare it. A host-owned tool or framework (`vite`, `react`, `typescript`) goes in `peerDependencies`, so the consumer resolves exactly one copy; mark it optional in `peerDependenciesMeta` when only a subpath needs it. Adding an explicit return type does not fix it: the annotation still names the module

## Peer ranges

- A peer stays external, so the host's installed copy runs. A new import from a peer raises the range's floor to the first version that exports that symbol; a loose floor (`>=1`) installs cleanly and then the import is `undefined` at runtime
- Raise the floor in the published `package.json`, not the workspace root. To find the first version: `git log -S '<Symbol>' --oneline` in the peer's repo, then `git tag --contains <sha> | sort -V | head -1`

```json
{ "peerDependencies": { "@acme/ui": ">=1.111.0" } }
```

## JSDoc

- Every public export gets a one-line description, `@param` and `@returns` where the types do not say it all, `@example` when usage is not obvious, `@throws` when it throws, and `@deprecated` naming the replacement
