# How do I manage client/UI state?

Canonical example: [`src/test/zustand-pattern.test.tsx`](../../src/test/zustand-pattern.test.tsx).
Background: [ADR-0015](../07-decisions/adr/0015-zustand-for-client-state.md).

## What problem does this solve?

Some state is neither server data (TanStack Query) nor local component state (`useState`) — it is
shared across components but has nothing to do with the backend: UI mode, a wizard's current step, a
client-side selection. Zustand is the approved store for that.

## Where does this code belong?

Split in two, because `zustand`'s default entry point (`create()`) returns a React hook — importing
it in `application/` would make business logic framework-dependent by stealth:

```text
Presentation           zustand/react's useStore()   ← the only place the React binding is allowed
       ↓
Application/state/     zustand/vanilla's createStore()  ← framework-free, testable with no DOM
```

## Canonical example

```ts
// application/state/ — zustand/vanilla only; no React import
import { createStore } from 'zustand/vanilla'

interface CounterState {
  readonly count: number
  increment: () => void
}
function createCounterStore(initial = 0) {
  return createStore<CounterState>((set) => ({
    count: initial,
    increment: () => set((s) => ({ count: s.count + 1 })),
  }))
}
```

```tsx
// presentation/ — zustand/react only
import { useStore } from 'zustand/react'

function Counter({ store }: { store: ReturnType<typeof createCounterStore> }) {
  const count = useStore(store, (s) => s.count)
  return <button onClick={() => store.getState().increment()}>count: {count}</button>
}
```

## What NOT to do

- Do not `import { create } from 'zustand'` (or `zustand/react`) in `application/` — only
  `zustand/vanilla` is allowed there, enforced by a precise `boundaries/dependencies` carve-out in
  `eslint.config.js`.
- Do not import `zustand` (either entry point) in `core/`, or in feature
  `domain/`/`infrastructure/`.
- Do not put derived/computed values that depend on other stores' state inside the store itself if a
  plain selector in `presentation/` would do — keep the store's own shape minimal.

## Why this boundary exists

`createStore` from `zustand/vanilla` is a plain, synchronous, framework-free store — same category
as a Zod-validated business rule. `useStore` from `zustand/react` is the presentation-only binding.
Splitting them is what lets `application/` stay testable with `store.getState()`/`store.subscribe()`
and zero DOM, proven in `zustand-pattern.test.tsx`'s first `describe` block.

## What happens if we replace the underlying technology?

The vanilla store and the React binding both change; the store's own data and actions do not, since
they were never coupled to Zustand's API beyond `set`/`getState`/`subscribe`.
