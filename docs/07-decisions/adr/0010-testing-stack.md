# ADR-0010: Testing stack — Vitest, Testing Library, Playwright

- **Status:** Accepted
- **Date:** 2026-08-11
- **Deciders:** Frontend architecture

## Context

The architecture's main promise — that business logic is testable without rendering the app, and
that infrastructure is replaceable — is only real if the test tooling makes those tests the cheapest
ones to write.

Requirements: fast unit tests in Node, a DOM environment for component tests, user-centric component
queries, and a small number of real-browser end-to-end tests against the production build.

## Decision

| Layer                                 | Tool                                                                     | Reason                                                                                                                                                                               |
| ------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Runner (unit, component, integration) | **Vitest 4**                                                             | Shares Vite's transform pipeline and config, so tests resolve modules exactly as the app does — no second build configuration to keep in sync. Fast watch mode; Jest-compatible API. |
| DOM environment                       | **jsdom 29**                                                             | Mature and standards-faithful. Version 29 pinned to match our Node engine range (jsdom 30 requires Node ≥ 22 transitively).                                                          |
| Component queries                     | **Testing Library** (`@testing-library/react`, `jest-dom`, `user-event`) | Enforces querying by accessible role/label, which makes accessibility regressions fail tests.                                                                                        |
| E2E                                   | **Playwright**                                                           | Reliable auto-waiting, real Chromium, trace/debug tooling, runs the production preview build.                                                                                        |
| Coverage                              | **`@vitest/coverage-v8`**                                                | Reporting only — no ratio gate ([testing strategy §2](../../04-engineering/testing-strategy.md#2-layers)).                                                                           |

Deliberately **not** installed: a mocking framework beyond Vitest's built-in `vi`, and an HTTP mock
server (MSW). The architecture makes ports trivially fakeable with plain objects, so module mocking
is rarely justified; MSW enters when there is a real API contract to mock
([ADR-0009](./0009-deferred-product-dependent-decisions.md), item 12).

## Alternatives considered

| Option                                  | Why rejected                                                                                                                                                       |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Jest                                    | Requires a parallel transform/module-resolution configuration alongside Vite, which drifts. Slower on ESM+TS.                                                      |
| happy-dom instead of jsdom              | Faster, but diverges from browser behaviour in ways that produce false confidence. jsdom's fidelity matters more than a few hundred milliseconds.                  |
| Cypress                                 | Heavier, slower in CI, weaker parallelism and trace tooling than Playwright today.                                                                                 |
| Vitest browser mode for component tests | Promising, and real-browser component tests are attractive — but it adds browser provisioning to the fast inner loop. Revisit once the component surface is large. |
| Enzyme-style shallow rendering          | Tests implementation, not behaviour. Contrary to the testing strategy.                                                                                             |
| No E2E                                  | Nothing else catches provider/config/build wiring failures.                                                                                                        |

## Consequences

**Positive**

- One config (`vite.config.ts`) drives dev, build, and tests — module resolution cannot diverge.
- Domain and application tests run in Node with no DOM, in milliseconds.
- Accessible-query-first component tests make a11y regressions visible.
- E2E runs against the real production build, so it catches config and bundling failures.

**Negative / accepted costs**

- Playwright browsers are a large download; `setup.sh` installs them only with `--with-e2e`, and CI
  installs Chromium only.
- jsdom is not a browser: layout, real focus behaviour and some APIs differ. Anything depending on
  those belongs in E2E.
- jsdom is pinned below `latest` to match our Node floor; revisit with the Node upgrade.

## Replacement cost

Low. Vitest's API is Jest-compatible; Testing Library queries are framework-agnostic. Replacing
Playwright would rewrite `e2e/` only — currently one file.

## Revisit when

- Node's supported floor moves to 22+ (unpin jsdom).
- The component surface grows enough that real-browser component testing pays for itself.
