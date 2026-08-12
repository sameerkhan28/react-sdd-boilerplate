# Architecture Decision Records

An ADR captures a decision that was **hard to make and expensive to reverse**, together with the
context that made it correct at the time and the alternatives that were rejected.

## When to write one

Write an ADR for:

- framework, build, or language-level tooling choices
- folder/layer architecture and dependency boundaries
- API, error, configuration, or state architecture
- adding or replacing a significant third-party dependency
- testing strategy changes
- deliberately **deferring** a decision (this is a decision — record it)

Do **not** write one for: formatting preferences, adding a lint rule that follows from an existing
ADR, routine dependency bumps, or anything reversible in an afternoon.

## Process

1. Copy [`_template.md`](./_template.md) to `NNNN-short-title.md` (next free number).
2. Status starts as `Proposed`; it becomes `Accepted` when merged.
3. Never edit an accepted ADR's decision. To change it, write a new ADR and set the old one to
   `Superseded by ADR-NNNN`.
4. Link the ADR from the architecture document it affects.

## Index

| #                                                              | Title                                                  | Status                                                                                                      |
| -------------------------------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| [0001](./0001-build-tooling-and-framework-baseline.md)         | Build tooling and framework baseline                   | Accepted                                                                                                    |
| [0002](./0002-pin-typescript-6-defer-typescript-7.md)          | Pin TypeScript to 6.0.x, defer TypeScript 7            | Accepted                                                                                                    |
| [0003](./0003-layered-feature-oriented-source-architecture.md) | Layered, feature-oriented source architecture          | Accepted                                                                                                    |
| [0004](./0004-enforce-dependency-boundaries-with-eslint.md)    | Enforce dependency boundaries with ESLint              | Accepted                                                                                                    |
| [0005](./0005-http-boundary-over-native-fetch.md)              | HTTP boundary over native fetch                        | Superseded by [0017](./0017-axios-as-approved-http-transport.md)                                            |
| [0006](./0006-validation-contract-with-zod-adapter.md)         | Validation contract with a Zod adapter                 | Accepted                                                                                                    |
| [0007](./0007-dependency-injection-without-a-framework.md)     | Dependency injection without a framework               | Accepted                                                                                                    |
| [0008](./0008-state-management-deferred.md)                    | State management deferred                              | Superseded by [0012](./0012-tanstack-query-for-server-state.md), [0015](./0015-zustand-for-client-state.md) |
| [0009](./0009-deferred-product-dependent-decisions.md)         | Deferred product-dependent decisions                   | Accepted                                                                                                    |
| [0010](./0010-testing-stack.md)                                | Testing stack: Vitest, Testing Library, Playwright     | Accepted                                                                                                    |
| [0011](./0011-routing-with-react-router.md)                    | Routing with React Router, confined to `app/router`    | Accepted                                                                                                    |
| [0012](./0012-tanstack-query-for-server-state.md)              | TanStack Query for server state                        | Accepted                                                                                                    |
| [0013](./0013-react-hook-form-for-forms.md)                    | React Hook Form for forms                              | Accepted                                                                                                    |
| [0014](./0014-openapi-contract-with-openapi-typescript.md)     | OpenAPI contract, generated with `openapi-typescript`  | Accepted                                                                                                    |
| [0015](./0015-zustand-for-client-state.md)                     | Zustand for client/application state                   | Accepted                                                                                                    |
| [0016](./0016-i18next-for-internationalization.md)             | i18next + react-i18next for internationalization       | Accepted                                                                                                    |
| [0017](./0017-axios-as-approved-http-transport.md)             | Axios as the approved HTTP transport (supersedes 0005) | Accepted                                                                                                    |
