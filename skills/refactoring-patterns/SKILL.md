---
name: refactoring-patterns
description: Frontend refactoring judgment - when an extraction to a service, hook, or utility is worth it, and where each smell moves. Use when refactoring React components, extracting hooks or services, or identifying and fixing code smells in frontend code.
user-invocable: false
---

# Frontend Refactoring Patterns

Enforced by lint on every edit, so this skill does not restate them: `claude-rules/` `no-fetch-in-component`, `no-fetch-in-effect`, `layer-boundaries`, `query-key-constants`, `no-setter-prop`, `max-component-props`, `no-complex-jsx-prop`, `no-classname-ternary`, `no-hardcoded-options`, `no-direct-storage`, and `max-function-lines`. Each message names the target shape.

What follows needs judgment.

## Is the extraction worth it

Load `codebase-design` for the vocabulary. The two tests that decide most extractions:

- THE DELETION TEST. Imagine deleting the thing you are about to extract. If complexity vanishes, it was a pass-through and is not worth extracting. If complexity reappears across N callers, it earns its keep
- DEEP, NOT SHALLOW. A good extraction hides a lot of behaviour behind a small interface. One whose interface is nearly as complex as its body only moved the code

Every move below passes both. When a case in your codebase does not, leave it inline.

## Where each smell moves

| Smell | Move it to |
| --- | --- |
| Server call in a component | A service function (the project's HTTP client, axios by default) read through a React Query hook, with its key in the shared query-keys module |
| Business rule in TSX (`score > 0.7 ? 'positive' : ...`) | A pure function in `utils/` with its own test |
| Related `useState` (data, isLoading, error) | React Query, or one custom hook that owns them |
| Sorting, filtering, or derived stats inline | A custom hook (`useSortedItems`, `useItemStats`); no memoization for small lists |
| Long or multi-line prop expression, complex string building | A named `const` above the JSX |
| A level or class picked by thresholds | A function that returns the level (`getUrgencyLevel(score)`), passed to `classNames` |
| Option lists written twice (type and JSX) | One `as const` array with a derived type (`typescript-types`) |
| Too many props | A custom hook, Context, or composition (`react-component`) |
