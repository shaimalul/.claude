---
name: react-component
description: React component judgment for structure, state ownership, Context, hooks, and memoization in a clean three-layer architecture. Use when writing or reviewing React components, custom hooks, or state management code in .tsx files.
user-invocable: false
---

# React Component Conventions

Enforced by lint on every edit, so this skill does not restate them: `claude-rules/` `layer-boundaries` (UI -> Hooks -> Services), `single-component-per-file`, `no-nested-component`, `max-function-lines`, `max-component-props` (10+), `props-type-naming` (`<Component>Props`), `handler-naming` (`handleX`), `no-setter-prop` (callback props are `onX`), `boolean-state-naming`, `constants-outside-component`, `upper-snake-constants`, `no-fetch-in-component`, `no-fetch-in-effect`, `query-key-constants`, `query-enabled-guard`, `no-unstable-context-value`, `no-direct-storage`, `no-index-key`, `no-random-key`, `no-classname-ternary`, `no-inline-style`, `no-svg-fixed-id`, `no-jsx-variable-return`, `no-empty-fragment-return`, `no-onclick-navigation`, and `react-hooks/*`.

What follows needs judgment.

## Structure

- Split presentational from container when a component both owns state or side effects and renders a lot of markup: the presentational part takes data and callbacks as props, the container holds state and calls hooks
- One folder per component with its test beside it (`UserCard/UserCard.tsx`, `UserCard.spec.tsx`). Screen-only components live in `screens/<Screen>/components/`; shared ones in `src/components/`
- Feature hooks and contexts stay in their feature folder. Promote to `common/` only when 3+ features use them
- Business rules (thresholds, classification, sorting) go to a `utils/` function or a hook, not inline in TSX: `<SentimentBadge sentiment={classifySentiment(score)} />`, not `{score > 0.7 ? 'positive' : 'negative'}`
- Prefer early returns for empty and error states, and name a compound condition (`const hasCyclesData = ...`) before testing it
- Use the design system component over native HTML where one exists (`design-system-patterns`)

## State

- Server data: React Query through a hook that calls a service
- `useState` for simple independent values; `useReducer` when the next state depends on the previous one or several fields change together
- Mutually exclusive states (idle, loading, success, error) are one discriminated union, not several booleans (`typescript-types`)
- Too many props (the lint flags 10+): move related state into a custom hook, share state that 3+ components at different depths need through Context, or compose with `children` when the parts have distinct jobs

## Context

- Use Context for state that 3+ components need; pass props for 1-2
- One focused context per domain, never one app-wide context
- Export a Provider and a `useX()` hook that throws when used outside the Provider:

```tsx
export const useUser = () => {
  const context = useContext(UserContext);
  if (!context) throw new Error('useUser must be used within UserProvider');
  return context;
};
```

## Memoization

- Default: no `useMemo` or `useCallback`. Add one only for a measured slow render, a genuinely expensive computation (thousands of items, heavy sorting), or a stable reference that correctness needs (an effect dependency, a Provider value)
