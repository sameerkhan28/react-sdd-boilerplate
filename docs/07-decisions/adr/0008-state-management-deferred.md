# ADR-0008: State management deferred

- **Status:** Superseded by [ADR-0012](./0012-tanstack-query-for-server-state.md) (server state) and
  [ADR-0015](./0015-zustand-for-client-state.md) (client/application state)
- **Date:** 2026-08-11
- **Deciders:** Frontend architecture

## Context

There is no PRD/BRD, therefore no known state requirements: no entities to cache, no cross-screen
workflows, no offline or optimistic-update needs, no known concurrency between views.

State libraries are chosen well when the state problem is known and badly when it is imagined.
Installing Redux, Zustand, or TanStack Query now would mean designing an application's data flow
around a guess, and every subsequent feature would inherit that guess as a convention.

## Decision

**Install no state management library and no server-cache library.** Record the seam instead.

The state model that applies today:

| Kind                          | Mechanism                                                |
| ----------------------------- | -------------------------------------------------------- |
| Component/view state          | `useState` / `useReducer`                                |
| Shared state within a feature | Feature `application/` layer, exposed via a feature hook |
| Server data                   | Feature port, called from a feature hook                 |
| Cross-feature state           | None exists. When one appears, it needs a specification. |

The rule that keeps this reversible: **presentation consumes state through feature hooks**
(`useSomething()`), never through a store's API directly. Whether a hook is backed by `useState`, a
Zustand store, or a query cache is an implementation detail of the feature's application layer.

Adoption criteria — introduce a library only when at least one is demonstrably true:

- Server data needs caching, deduplication, background refresh, or invalidation across features →
  evaluate a server-state library (TanStack Query or equivalent) **inside feature application
  layers**, behind hooks.
- Genuinely global client state appears (session, theme, notifications) that context + reducer
  handles badly → evaluate a small client-state library.
- Measured re-render problems that composition and memoisation cannot solve.

"Everyone uses one" is not an adoption criterion.

## Alternatives considered

| Option                                             | Why rejected (for now)                                                                                                                                 |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Zustand now                                        | Small and pleasant, but with no known state problem it becomes a global mutable object that features reach into — the coupling we are trying to avoid. |
| Redux Toolkit now                                  | Substantial structural commitment (slices, store shape, middleware) made before any requirement exists.                                                |
| TanStack Query now                                 | The most likely eventual addition, but it is a _server-cache_ decision that depends on backend contracts and cache semantics that do not exist yet.    |
| React Context for everything                       | Fine for a few stable values; poor for frequently-changing state due to re-render breadth. Available and used where appropriate.                       |
| Build our own abstraction over "some future store" | The worst option: an abstraction designed against no requirement, guaranteed to fit the eventual choice badly.                                         |

## Consequences

**Positive**

- No premature commitment; the decision is made when there is evidence.
- Smaller bundle and less to learn on day one.
- The hook seam means adoption later is feature-local, not a global migration.

**Negative / accepted costs**

- The first feature that needs server caching will carry the evaluation work.
- Without a library, a careless contributor may hand-roll caching in a component. Mitigated by the
  rule that presentation must not perform IO, and by review.

## Replacement cost

Adopting a library later changes the internals of feature hooks. Presentation components and domain
rules are unaffected, because neither knows how state is stored.

## Revisit when

- The backend API contract exists and the first data-heavy feature is specified.
- Any adoption criterion above is met — with evidence, not anticipation.
