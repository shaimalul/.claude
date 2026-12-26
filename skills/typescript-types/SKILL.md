---
name: typescript-types
description: TypeScript type design judgment - discriminated unions, deriving types from one source, enums vs literals, type guards, and function naming. Use when defining types, interfaces, enums, or reviewing TypeScript type usage for correctness and conventions.
user-invocable: false
---

# TypeScript Type Conventions

Enforced by lint on every edit, so this skill does not restate them: `@typescript-eslint/consistent-type-assertions` (no `as`), `@typescript-eslint/no-explicit-any`, `@typescript-eslint/no-non-null-assertion`, and `claude-rules/` `upper-snake-constants`, `enum-conventions`, `no-interface-prefix`, `prefer-optional-syntax`, `prefer-nullish-fallback`, `no-shadowing-react-event-import`, `no-primitive-alias`, `no-boolean-state-machine`, `boolean-state-naming`. `tsc --noEmit` (strict) catches an unnarrowed `unknown` in a catch block.

What follows needs judgment.

## Discriminated unions over optional fields

When fields only make sense together, model each case as its own type with a literal tag, and switch on the tag. Optional fields allow impossible mixes.

```typescript
// Bad - a circle with a width type-checks
type Shape = { radius?: number; width?: number; height?: number };

// Good - each case carries only its fields
type Shape = { kind: 'circle'; radius: number } | { kind: 'rectangle'; width: number; height: number };
```

- The same goes for exclusive states (idle, loading, success, error) and multi-step flows: one `status` union, where each variant carries only its own data
- An exhaustive `switch` on the tag lets the compiler report a missed case

## One source for every type

- Derive from the source type, never restate it: `User['id']` for one property, `Pick`, `Omit`, `Partial` for several
- A list of options defines its type: `const SORT_OPTIONS = [...] as const`, then `type SortKey = (typeof SORT_OPTIONS)[number]['value']`, and a type guard built on the same array (`SORT_OPTIONS.some(...)`). Every field that holds one of those values uses the derived type, not `string`
- Do not copy an enum value into a constant (`const ACTIVE_STATUS = 'active'`) when the enum exists

## Enums, literals, and guards

- Compare a value typed as `string` against an enum member (`EvaluationStatus.COMPLETED`), not a raw string. A field already typed as a literal union may compare to its literals, since the compiler checks them
- Enum names: singular for one choice (`LogLevel`, `EntityType`), plural for flags or sets used together (`Permissions`)
- Narrow with a type guard (`(value: string): value is Status => ...`), never a cast
- In a catch block, narrow before passing the error on: `error instanceof Error ? error : new Error(String(error))`

## Function names

- `get` and `fetch` read data (API, database, store). `create` or `make` builds an object, `determine` or `compute` calculates. `getUserOption(data)` that only maps data misleads: call it `createUserOption`
