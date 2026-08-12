# ADR-0012: TanStack Query for server state

- **Status:** Accepted
- **Date:** 2026-08-11
- **Deciders:** Frontend architecture

## Context

ADR-0008 deferred server-state management until a real requirement existed. The technology policy
adopted in this pass of the foundation decides it: **TanStack Query**, approved specifically for
server state (data that originates from the backend), distinct from Zustand's role for
client/application state (ADR-0015). Server state has caching, invalidation, retry and staleness
concerns that plain component state or a generic store do not model; treating it as "just state" is
what leads teams to hand-roll a worse version of what TanStack Query already does well.

The open question was not _whether_ — it was approved before this ADR was written — but _how it fits
without becoming another place business logic accidentally lives_.

## Decision

`QueryClient` is constructed once, at the composition root
(`src/app/providers/create-query-client.ts`), exactly like `AppServices` and the Axios instance. It
is provided to the tree via TanStack Query's own `QueryClientProvider` inside `AppProviders`,
threaded as an explicit, externally constructed prop — mirroring how `services` already flows — so
tests can inject a fresh, isolated client per test.

**No wrapper is built around `useQuery`/`useMutation`.** This mirrors ADR-0011's decision not to
wrap React Router: server state _is_ what TanStack Query owns, so there is no separate stable
concept behind it left to protect. A feature's presentation-layer hook calls `useQuery` directly,
with a `queryFn` that calls an already framework-free `application/` function taking a port
(`HttpClient`) as a parameter:

```text
Presentation (hook, uses TanStack Query)
      ↓ calls as queryFn/mutationFn
Application (plain async function, no React, no TanStack import)
      ↓ takes as a parameter
HttpClient port
```

Because the HTTP adapter (ADR-0005/ADR-0017) already converts every failure into `AppError` before
it ever reaches TanStack Query, **no second error-normalisation layer exists inside the query
client**. `query.error` is already an `AppError`; presentation branches on `.kind` the same way it
would for any other failure. The `QueryCache`'s `onError` callback exists only to log, using the
injected `Logger` — not to translate.

Retry policy reuses the error model instead of re-deciding it: `defaultOptions.queries.retry` checks
`error.retryable` (already computed by `AppError`) and caps at two attempts. Mutations keep TanStack
Query's own default of no automatic retry — a mutation is a side effect, and retrying one safely
requires knowing it is idempotent, which is a per-endpoint fact this foundation cannot know ahead of
a real API contract.

`staleTime`/`gcTime` are left at TanStack Query's own defaults. Per-resource freshness is a product
decision with nothing to tune yet (product-status.md) — see ADR-0009.

### Query-key convention

A feature's `application/` layer owns a small, plain key-factory object — just tuples, zero TanStack
import, e.g. `{ all: ['thing'], detail: (id) => ['thing', 'detail', id] }`. This keeps "what
identifies this data" (a data-shape question, safely framework-free) out of the presentation layer,
while the actual `useQuery` call (which must be a hook) stays in presentation. No shared,
cross-feature key registry is created — key structure is scoped to the feature that owns the data,
avoiding a premature "key taxonomy" abstraction before real features exist.

## Alternatives considered

| Option                                           | Why rejected                                                                                                                                                                              |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Custom wrapper hook over `useQuery`              | Duplicates TanStack Query's own API for no replaceability gain; the library already _is_ the boundary for this concern.                                                                   |
| Normalising errors again inside the query client | Redundant — the HTTP adapter already guarantees every failure is an `AppError` before TanStack Query sees it. A second normalisation layer would be dead code disguised as defensiveness. |
| Retrying mutations by default                    | Would silently assume every mutation is idempotent, which is false in general and unknowable without a real API contract.                                                                 |
| A shared cross-feature query-key registry        | Premature: no second feature exists yet to prove the registry is worth its indirection. Revisit if key collisions or cross-feature invalidation become a real problem.                    |
| SWR                                              | Also approved-adjacent in the wider ecosystem, but not the technology decided; would compete with TanStack Query for the same concern with no reason to run two.                          |

## Consequences

**Positive**

- Server-state caching, retries, and invalidation are handled by a library built for it, not
  hand-rolled.
- Retry policy is derived from the existing `AppError.retryable`, so the two systems cannot drift
  apart silently.
- `QueryClient` construction is testable and isolated exactly like every other composition-root
  artifact (`createTestQueryClient()` in `src/test/`).
- Domain and application layers remain framework-free; only presentation imports
  `@tanstack/react-query`.

**Negative / accepted costs**

- `staleTime`/`gcTime` tuning is deferred — the first data-heavy feature inherits that decision
  along with real caching requirements.
- The query-key convention is documented, not enforced by tooling; a feature could still scatter ad
  hoc key strings. Revisit if this becomes a recurring review finding.

## Replacement cost

Presentation-layer hooks and the composition-root factory change; the framework-free `application/`
functions they call, and the domain rules beneath them, do not, because they never imported TanStack
Query in the first place.

## Revisit when

- The first real feature needs server data and the query-key convention gets its first real test.
- `staleTime`/`gcTime` defaults prove wrong for a real resource's freshness requirements.
