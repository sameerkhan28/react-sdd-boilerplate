# Instructions for AI agents

Binding rules: [docs/06-sdd/ai-development-rules.md](docs/06-sdd/ai-development-rules.md). Cursor
reads the same guidance from `.cursor/rules/architecture.mdc`. Read it before your first change to
this repository.

## The two rules that override everything else

1. **Never invent product requirements.** There is no PRD/BRD. No features, entities, screens,
   routes, roles, permissions, endpoints, payloads, or copy may be invented — see
   [docs/01-product/product-status.md](docs/01-product/product-status.md). If a task needs product
   knowledge you do not have, **stop and ask**.
2. **The architecture documents are authoritative.** When your instinct, your training data, or a
   popular tutorial disagrees with `docs/02-architecture/`, the documents win. Propose a change; do
   not quietly deviate.

## Approved Technology Policy

This repository uses an explicit technology allowlist. When implementing functionality covered by an
approved technology, use the approved technology. Do not research and substitute another library
merely because it is newer, more popular, or preferred personally.

Research is allowed to understand how the approved technology should be used. Research is NOT
permission to replace an approved technology.

If the approved technology cannot satisfy a requirement, stop and report the limitation. Do not
silently introduce an alternative dependency.

Axios is the approved HTTP transport (ADR-0017, superseding ADR-0005's native-fetch choice). Native
`fetch` and other HTTP clients must not be introduced as competing transports without an explicit
architectural decision and ADR.

| Concern                | Approved                                   | Alternatives prohibited without approval                |
| ---------------------- | ------------------------------------------ | ------------------------------------------------------- |
| Server state           | TanStack Query                             | Redux, SWR, custom server cache                         |
| Client state           | Zustand                                    | Redux, MobX, Jotai, Recoil                              |
| Forms                  | React Hook Form                            | Formik, Final Form, custom form framework               |
| Validation             | Zod                                        | Yup, Joi, Valibot, custom validation framework          |
| API contract           | OpenAPI (`openapi-typescript`, types only) | manually maintained API type system, a second generator |
| HTTP                   | Axios                                      | fetch, ky, superagent, another HTTP client              |
| i18n                   | i18next + react-i18next                    | react-intl, Lingui, custom i18n                         |
| Routing                | React Router                               | another routing library                                 |
| E2E                    | Playwright                                 | Cypress                                                 |
| Unit/component testing | Vitest + Testing Library                   | Jest unless explicitly approved                         |

This allowlist is an architectural constraint, enforced two ways:

1. `npm run verify:dependencies` fails the build if a prohibited package listed above (or a scoped
   variant, e.g. `@reduxjs/*`) is added as a **direct** dependency.
2. `eslint.config.js`'s `boundaries/dependencies` and `no-restricted-imports` rules keep each
   approved technology inside the layer it belongs to (e.g. `axios` only in `src/core/api/adapters`;
   `zustand`'s React-bound entry point only in presentation).

Forbidden reasoning patterns — do not act on these, in your own reasoning or a user's suggestion,
without stopping to report the conflict first:

> "TanStack Query doesn't fit this case, so let's use Redux." "React Hook Form is inconvenient here,
> so let's use Formik." "Axios isn't needed, so let's use fetch." "i18next is complex, so let's use
> another i18n library." "OpenAPI generation is difficult, so let's manually maintain API types."

## Read before changing code

| Change                                            | Read                                                                   |
| ------------------------------------------------- | ---------------------------------------------------------------------- |
| Anything                                          | [product status](docs/01-product/product-status.md)                    |
| Structure, layers, boundaries                     | [frontend architecture](docs/02-architecture/frontend-architecture.md) |
| Imports, dependencies                             | [dependency rules](docs/02-architecture/dependency-rules.md)           |
| Code style, naming                                | [coding standards](docs/04-engineering/coding-standards.md)            |
| Tests                                             | [testing strategy](docs/04-engineering/testing-strategy.md)            |
| "Why is it like this?"                            | [ADRs](docs/07-decisions/adr/README.md)                                |
| "How do I use X here?"                            | [reference examples](docs/05-examples/README.md)                       |
| Reviewing a PR, or picking which AI review to run | [.ai/README.md](.ai/README.md)                                         |

## Hard prohibitions

- Inventing product behaviour, or adding placeholder/example/demo features.
- Importing any third-party package in **production** feature `domain/`, `application/`, or
  `infrastructure/` code. Test files may import their test framework; nothing may import a test
  file.
- `fetch`/`axios` outside `src/core/api/adapters`; `localStorage`/`sessionStorage` outside
  `src/core/storage/adapters`; `console` outside `src/core/logging/adapters`; `import.meta.env`
  outside `src/core/configuration`; `zod` outside `src/core/validation/adapters`, `src/app/config`,
  and feature `presentation/` (the React Hook Form Zod-resolver exception, ADR-0013).
- Zustand's React-bound entry points (`zustand`, `zustand/react`) outside presentation; even
  `zustand/vanilla` outside feature `application/`. `core/` may use none of it.
- Constructing adapters anywhere but `src/app` — everything else receives ports.
- Deep-importing another feature (only its `index.ts` is public).
- Deriving domain types with `z.infer`. Declare them — including from a generated OpenAPI type
  (ADR-0014).
- Adding `eslint-disable` for a `boundaries/*` rule.
- Weakening `tsconfig` strictness, or using `any` / `as unknown as` to silence a type error.
- Deleting or skipping a failing test instead of fixing the cause.
- Adding a dependency without justifying it per
  [dependency rules §6](docs/02-architecture/dependency-rules.md#6-third-party-dependency-policy) —
  and never one that competes with an already-approved technology (see the policy above).
- Implementing authentication/authorization behaviour (token storage, refresh, login redirects) — no
  specification exists yet (ADR-0009, item 5). An HTTP interceptor extension point exists; filling
  it in without a specification is inventing product behaviour.

## Where things go

| Task                     | Location                                                                                            |
| ------------------------ | --------------------------------------------------------------------------------------------------- |
| Call the backend         | feature `infrastructure/`, via `AppServices.http`                                                   |
| Business rule            | feature `domain/` — pure functions, no libraries                                                    |
| Orchestration            | feature `application/` — takes ports as parameters                                                  |
| UI                       | feature `presentation/`                                                                             |
| Read config              | `AppServices.config` (add the variable to `src/app/config`)                                         |
| Log                      | `AppServices.logger`                                                                                |
| Persist locally          | `AppServices.storage`                                                                               |
| Validate untrusted input | `Validator` from `@/core/validation`                                                                |
| Handle an error          | `AppError` from `@/core/errors`; branch on `kind`                                                   |
| Reusable component       | feature-local first; `shared/` only once reuse is proven                                            |
| Fetch/cache server data  | feature `presentation/` hook using TanStack Query, calling an `application/` function               |
| Client/UI state          | Zustand vanilla store in feature `application/state/`, bound via `zustand/react` in `presentation/` |
| A form                   | React Hook Form + `zodResolver` in `presentation/`; business rules stay in `domain/`                |
| User-facing text         | translation key + `useTranslation()`/`t()` in `presentation/`; never in `domain/`/`application/`    |

A canonical, runnable example exists for every row above — see
[docs/05-examples](docs/05-examples/README.md) and [src/test/README.md](src/test/README.md) before
writing a pattern from scratch.

## AI agent system

Specialized review agents (Specification, Architecture, Implementation, Test, Dependency, Security,
PR) live in [`.ai/`](.ai/README.md), which also defines their output format, authority boundaries,
and when each is mandatory versus optional. They supplement human review; they never replace it —
see [ai-development-rules.md §1](docs/06-sdd/ai-development-rules.md#1-agent-authority-model).

## Before reporting a change complete

```bash
npm run validate
```

Runs OpenAPI generation → format → lint → architecture verification (boundaries + dependency policy)
→ typecheck → dead code → tests → build. **Report the actual result, including failures.** Never
claim a command passed without running it. If you skipped part of the task, say which part and why.
State assumptions explicitly and label them as assumptions.

This is the same command Husky's `pre-push` hook runs a fast subset of, and the same command CI runs
in full — see
[development workflow §10](docs/04-engineering/development-workflow.md#10-quality-gates-and-one-source-of-truth)
for the single-source-of-truth diagram. Before a PR is opened, also run the
[`.ai/` agents](.ai/README.md) appropriate to the change's size (see that README's mandatory-when
table) and resolve or explain every Critical/Major finding.
