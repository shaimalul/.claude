---
name: useeffect-patterns
description: useEffect judgment - when an effect is the right tool and what to use instead (event handler, derived value, React Query, key, app-level setup). Use when writing or reviewing useEffect hooks, diagnosing infinite loops, or deciding between useEffect and React Query.
user-invocable: false
---

# useEffect Judgment

Enforced by lint on every edit, so this skill does not restate them: `react-hooks/rules-of-hooks`, `react-hooks/exhaustive-deps` (missing and unstable dependencies), and `claude-rules/` `effect-needs-deps`, `effect-needs-cleanup`, `no-fetch-in-effect`, `no-derived-state-effect`, `no-reset-state-effect`, `no-duplicate-effect-deps`, `no-stale-state-read`, `layout-effect-for-measure`, `prefer-sync-external-store`.

What follows needs judgment. An effect is the exception: it synchronizes React with a system outside React.

## Three questions before writing an effect

1. Is there an external system (network, a browser API, a third-party widget, a subscription)? If not, you probably need no effect
2. Who triggers it? A user action (click, type, submit) belongs in the event handler, not in an effect that watches the state the action set
3. How is the value computed? From props or state: compute it during render. From the server: React Query. A subscription or a listener: an effect with cleanup

```tsx
// Bad - the effect reacts to state a click set
useEffect(() => {
  if (product.isInCart) showNotification(`Added ${product.name}`);
}, [product.isInCart]);

// Good - the handler does it at the moment of the action
const handleAddToCart = (product: Product) => {
  setCart(previous => [...previous, product]);
  showNotification(`Added ${product.name}`);
};
```

## Where an effect fits

- A subscription to an external system (WebSocket, event emitter) and a listener on `window` or `document`, each returning its cleanup
- A third-party widget (chart, map) and imperative DOM work (focus, scroll)
- A timer, and analytics on a page view or a state change

## Other judgment calls

- One-time library setup (analytics pixel, `mermaid.initialize`) belongs at app start or in a module-level singleton, not in a component effect
- Two effects on the same dependencies: combine them when the work is related; when it is not, give each its own custom hook
- Reset by `key` remounts the whole subtree. When some state must survive the change, keep a reset effect for the rest
- Depend on primitives (`user.id`), not on an object rebuilt every render
