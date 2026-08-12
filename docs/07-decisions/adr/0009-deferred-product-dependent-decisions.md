# ADR-0009: Deferred product-dependent decisions

- **Status:** Accepted
- **Date:** 2026-08-11
- **Deciders:** Frontend architecture

## Context

Several architectural decisions cannot be made responsibly without product requirements or a backend
API contract. Leaving them undecided is correct — but leaving them _unrecorded_ means each will be
made accidentally, by whoever first needs it, under deadline, without review.

This ADR records the deferrals so they are visible, owned, and revisited deliberately.

## Decision

Defer the decisions below. For each, the **seam** — where it will enter the architecture — is fixed
now, so that deferring costs nothing structurally.

| #   | Decision                                | Blocked on                                        | Seam it enters through                                                                                     | Risk if decided badly later                                                                                                                                       |
| --- | --------------------------------------- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | UI component library / design system    | Designs, brand, accessibility target              | `shared/components` + theme in `app/providers`                                                             | Medium — high migration cost once components proliferate. Mitigation: build product UI from `shared/components`, not from library primitives imported everywhere. |
| 2   | Server-state / caching library          | Backend contract, cache semantics                 | Feature `application/`, behind hooks ([ADR-0008](./0008-state-management-deferred.md))                     | Low — feature-local                                                                                                                                               |
| 3   | Client state library                    | Real cross-cutting state requirement              | Feature `application/`, behind hooks                                                                       | Low                                                                                                                                                               |
| 4   | Form library                            | Designs + form complexity                         | Feature `presentation/`, bound to `Validator` ([ADR-0006](./0006-validation-contract-with-zod-adapter.md)) | Low                                                                                                                                                               |
| 5   | Authentication & session model          | Product + backend (cookie vs token, refresh, SSO) | New `core/auth` capability + an `HttpClient` decorator for credentials                                     | **High** — touches transport, routing, and every protected view. Should be specified early.                                                                       |
| 6   | Authorization model (roles/permissions) | Product                                           | Feature `domain/` predicates + a route guard in `app/router`                                               | High — permission checks scattered in components are very costly to unwind                                                                                        |
| 7   | Error presentation and copy             | Product, UX writing                               | `AppError.kind` → presentation mapping                                                                     | Low — the error _model_ already exists                                                                                                                            |
| 8   | Error reporting / monitoring provider   | Ops decision                                      | `core/logging/adapters`                                                                                    | Low — the `Logger` port already exists                                                                                                                            |
| 9   | Analytics provider and event taxonomy   | Product                                           | New `core/analytics` capability                                                                            | Medium — the taxonomy is the expensive part, not the SDK                                                                                                          |
| 10  | Internationalization                    | Product/market                                    | Message catalogue + provider in `app/providers`                                                            | **High** — retrofitting i18n across existing UI is expensive. Decide before significant UI is built.                                                              |
| 11  | Date/time library and timezone policy   | Product data semantics                            | `shared/utils` or a `core/time` capability                                                                 | Medium — timezone bugs are correctness bugs                                                                                                                       |
| 12  | HTTP mocking (MSW) for tests            | A real API contract to mock                       | Test setup only                                                                                            | Low                                                                                                                                                               |
| 13  | Browser/device support matrix           | Product                                           | `build.target` in `vite.config.ts`, Playwright projects                                                    | Medium — affects bundle size and polyfill strategy                                                                                                                |
| 14  | Accessibility conformance target        | Product/legal                                     | Component standards + automated a11y checks in CI                                                          | Medium — cheaper to hold a standard than to retrofit                                                                                                              |
| 15  | Feature flags / experimentation         | Product                                           | `AppConfig` + a `core/flags` capability                                                                    | Low                                                                                                                                                               |
| 16  | Deployment target and CI/CD delivery    | Ops                                               | CI workflow (build gates already exist)                                                                    | Low                                                                                                                                                               |
| 17  | Bundle-size and performance budgets     | Product NFRs                                      | CI check on build output                                                                                   | Low                                                                                                                                                               |

Numbers 5, 6 and 10 are flagged for **early specification**: their retrofit cost is
disproportionately high, and they are the ones most likely to be needed sooner than expected.

## Alternatives considered

| Option                                       | Why rejected                                                                                                                                            |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Decide everything now with sensible defaults | Guesses become conventions the moment they are merged, and are then defended rather than revisited.                                                     |
| Leave them undocumented                      | Guarantees they are decided implicitly, by accident, without review.                                                                                    |
| Build empty abstractions for each            | Abstractions designed against no requirement fit the eventual requirement badly, while adding immediate complexity. Explicitly prohibited by the brief. |

## Consequences

**Positive**

- Deferral is explicit, owned, and reviewable rather than accidental.
- Each item has a known entry point, so adoption is a local change.
- Nothing is stubbed out, so there is no fake architecture to unwind.

**Negative / accepted costs**

- The first feature needing one of these carries the evaluation cost.
- This table must be maintained as items are decided — each becomes its own ADR.

## Revisit when

The PRD/BRD is approved, or the Python backend publishes its API contract — whichever comes first.
At that point, walk this table top to bottom and convert each unblocked row into a specification or
an ADR.
