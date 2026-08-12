# ADR-0007: Dependency injection without a framework

- **Status:** Accepted
- **Date:** 2026-08-11
- **Deciders:** Frontend architecture

## Context

The architecture requires dependency inversion: application and feature code must depend on ports
(`HttpClient`, `Logger`, `KeyValueStorage`) and receive implementations from outside. This is what
makes business logic testable and infrastructure replaceable.

The question is only _how_ implementations reach the code that needs them — not whether they are
injected.

## Decision

A **plain typed object, constructed at the composition root, passed through React context**.

```ts
// core/services — framework-free port aggregate
interface AppServices {
  readonly config: AppConfig
  readonly http: HttpClient
  readonly logger: Logger
  readonly storage: KeyValueStorage
}
```

- `app/providers` constructs the concrete adapters and assembles `AppServices`. It is the only place
  in the codebase that imports `core/*/adapters` (lint-enforced).
- `shared/services` owns the React binding: `<ServicesProvider>` and `useServices()`.
- Application- and domain-layer functions take what they need as **parameters** — not the whole
  container, and never the React hook.

`core/services` and `shared/services` are separate modules on purpose: the port aggregate stays free
of React so application-layer code can reference the `AppServices` type without importing a React
module, and the React context lives in `shared/` so both `app/` and `features/` can use it without
creating an `app ⇄ feature` import cycle.

No DI container, no decorators, no `reflect-metadata`, no service locator, no registry.

## Alternatives considered

| Option                                                                     | Why rejected                                                                                                                                                                                                                                                        |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A DI container (InversifyJS, tsyringe, TypeDI)                             | Requires decorators and metadata reflection (incompatible with `erasableSyntaxOnly`), adds runtime resolution failures that types cannot catch, and solves a problem — deep graphs of interchangeable implementations — that a frontend of this size does not have. |
| Module-level singletons (`export const http = createFetchHttpClient(...)`) | Import-time side effects, untestable without module mocking, no way to vary configuration per environment or per test. This is the pattern the architecture explicitly rejects.                                                                                     |
| Passing dependencies as props through the tree                             | Prop-drilling infrastructure through every component; couples intermediate components to things they do not use.                                                                                                                                                    |
| A global service locator (`services.get('http')`)                          | Stringly-typed, hides the dependency graph, and defeats the compiler.                                                                                                                                                                                               |
| Per-capability React contexts (one per service)                            | More providers, more boilerplate, no benefit — the services are constructed together and have the same lifetime.                                                                                                                                                    |

## Consequences

**Positive**

- Zero dependencies; the mechanism is ~40 lines of ordinary TypeScript and React.
- Fully type-checked: a missing or mistyped service is a compile error, not a runtime one.
- Tests construct the container explicitly with fakes — no module mocking anywhere.
- Swapping any adapter is one line in `app/providers`.

**Negative / accepted costs**

- The container must be threaded to non-React code explicitly (as function parameters). This is
  intentional — it keeps application logic out of React.
- `AppServices` grows as capabilities are added; if it ever becomes large enough that most consumers
  use a small slice, split it by capability rather than adding a container library.
- `useServices()` used carelessly inside deep components can hide dependencies. Mitigation:
  presentation calls feature hooks, and feature hooks read the container — not every component.

## Replacement cost

If a container is ever genuinely needed, `AppServices` is already the composition seam: the
container would be constructed in `app/providers` and produce the same object. No consumer changes.

## Revisit when

- `AppServices` exceeds roughly a dozen members, or its members acquire meaningfully different
  lifetimes (e.g. per-request/per-session scoping).
