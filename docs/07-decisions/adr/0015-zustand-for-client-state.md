# ADR-0015: Zustand for client/application state, split into a vanilla store and a React binding

- **Status:** Accepted
- **Date:** 2026-08-11
- **Deciders:** Frontend architecture

## Context

ADR-0008 deferred client-state management. The technology policy decides it: **Zustand**, approved
specifically for client/application state (UI preferences, wizard/workflow state, selection state) —
never for server state, which is TanStack Query's job (ADR-0012), and never for the domain layer.

The open question this ADR resolves: Zustand's default entry point (`create` from `'zustand'`)
returns a **React hook** — it is, by construction, a presentation-coupled API. Placing it anywhere
in `application/` would violate the same "framework-free business logic" principle every other layer
in this codebase is held to, and the task that motivated this decision explicitly warned against
exactly that: _"Where business logic is genuinely required, keep it independently testable rather
than hiding it inside Zustand actions."_

## Decision

Zustand is split along the same seam React Router (ADR-0011) and TanStack Query (ADR-0012) already
use — the library's own React-integrated entry point stays in presentation; the framework-free part
goes wherever the business logic actually lives:

```text
zustand/vanilla   createStore()      →  feature application/state/   (no React, testable with no DOM)
zustand/react     useStore()         →  feature presentation/        (subscribes a component)
```

A store is defined once, with `createStore` from `zustand/vanilla` — plain data plus intentional
actions, zero React import, unit-testable exactly like any other application-layer code (state
isolation between instances, action behaviour, subscriber notification — all provable with no DOM;
see `src/test/zustand-pattern.test.tsx`). A presentation-layer hook subscribes a component to that
same store instance via `useStore` from `zustand/react`. The vanilla store is the single source of
truth; the React binding is a thin, replaceable read.

This is enforced, not just documented: `eslint.config.js`'s `boundaries/dependencies` policy adds
one precise carve-out — feature `application/` may import specifically
`dependency: { source: 'zustand/vanilla' }` — while bare `zustand` and `zustand/react` remain banned
there, and both remain banned from `domain/` and `infrastructure/` entirely. `core/` is banned from
all three; state has no reason to exist in infrastructure.

Stores stay small and feature-owned, per capability — never one global `AppStore` aggregating
unrelated state. No store exists yet, because no feature exists yet to own one (product-status.md);
this ADR fixes _where a store will live and how it will be shaped_ without inventing one.

## Alternatives considered

| Option                                                                    | Why rejected                                                                                                                                                                                  |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Using Zustand's default `create()` everywhere, including in "application" | Exactly the coupling this ADR exists to prevent — it is a React hook, and importing it outside presentation would make application code framework-dependent by stealth.                       |
| A custom store abstraction wrapping Zustand                               | Would duplicate Zustand's own (already small) API for no replaceability gain, the same reasoning applied to React Router and TanStack Query.                                                  |
| One global `AppStore`                                                     | Explicitly rejected by the task brief and by dependency-rules.md §7's shared-code discipline: unrelated state in one container is exactly the "junk drawer" failure mode.                     |
| Redux, MobX, Jotai, Recoil                                                | Not the decided technology; enforced out as prohibited direct dependencies in `scripts/verify-dependencies.js`.                                                                               |
| Putting business logic inside Zustand actions                             | Rejected per the task's own guidance — logic hidden inside a store's actions is harder to test in isolation than a plain function; actions should call out to testable logic, not contain it. |

## Consequences

**Positive**

- Application-layer state logic is unit-testable with zero DOM, consistent with every other
  framework-free layer in this codebase.
- The React binding is a one-line subscription; swapping it (or Zustand's React integration itself)
  never touches the store's own logic or tests.
- The boundary is mechanically enforced (a fixture pair in `verify-boundaries.js` proves both
  directions: `zustand/vanilla` in `application/` lints clean, bare `zustand`/`zustand/react` there
  does not).

**Negative / accepted costs**

- Slightly more ceremony than calling `create()` directly in a component — two files (store, hook
  binding) instead of one. Accepted: the alternative reintroduces the coupling every other layer in
  this architecture is designed to avoid.
- No real store exists to prove the pattern against a real feature's actual requirements yet.

## Replacement cost

Replacing Zustand: the vanilla store's `createStore` call and the presentation hook's `useStore`
call change; the store's own data shape and actions — the actual business-relevant part — do not,
because neither ever depended on Zustand's specific API beyond those two call sites.

## Revisit when

- The first real feature needs client state and the vanilla/React split gets its first test against
  a real requirement (e.g. a genuinely complex selector, or `immer` middleware needs).
