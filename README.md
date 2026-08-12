# React Frontend — Engineering Foundation

A production-grade React frontend foundation built for a large application whose **product
requirements do not exist yet**.

There is no approved PRD/BRD. This repository therefore contains the engineering concerns that are
provably product-independent — build tooling, type safety, transport, error modelling,
configuration, logging, storage, validation contracts, testing, CI — and **no product functionality
at all**. That is deliberate, not incomplete. See
[docs/01-product/product-status.md](docs/01-product/product-status.md).

> **If you are about to add a feature, screen, entity, or endpoint: stop.** Read the product status
> document first. Nothing product-shaped may be invented here, by a human or an AI agent.

---

## Contents

- [What this repository is](#what-this-repository-is)
- [What it is not responsible for](#what-it-is-not-responsible-for)
- [Backend relationship](#backend-relationship)
- [Architecture](#architecture)
- [How do I...?](#how-do-i)
- [Repository structure](#repository-structure)
- [Technology stack](#technology-stack)
- [Prerequisites](#prerequisites)
- [Quick start](#quick-start)
- [Environment configuration](#environment-configuration)
- [Development commands](#development-commands)
- [Testing](#testing)
- [Production build](#production-build)
- [Architectural rules](#architectural-rules)
- [Dependency rules](#dependency-rules)
- [Spec-driven development](#spec-driven-development)
- [AI-assisted development](#ai-assisted-development)
- [Contribution workflow](#contribution-workflow)
- [Troubleshooting](#troubleshooting)
- [Documentation index](#documentation-index)

---

## What this repository is

The **browser-delivered React client**. It owns:

| Responsibility                                 | Where                                       |
| ---------------------------------------------- | ------------------------------------------- |
| Rendering, routing, interaction, accessibility | `src/app`, feature `presentation/`          |
| Client-side business rules                     | feature `domain/`                           |
| Use-case orchestration                         | feature `application/`                      |
| Talking to the backend over HTTP               | `src/core/api` + feature `infrastructure/`  |
| One application-wide error model               | `src/core/errors`                           |
| Typed, validated configuration                 | `src/core/configuration` + `src/app/config` |
| Logging and local persistence boundaries       | `src/core/logging`, `src/core/storage`      |
| Its own build, tests, and quality gates        | root config + `.github/workflows`           |

## What it is NOT responsible for

- **Business logic that belongs on the server.** Authorisation decisions, pricing, data integrity,
  and anything a user must not be able to bypass live in the backend. Client-side rules are for user
  experience, never for security.
- **The API contract.** Defined by the backend; consumed here.
- **Persistence of record.** Local storage is a cache/convenience only.
- **Authentication issuance.** Tokens/sessions are issued by the backend. The frontend's auth
  handling is [TBD](docs/07-decisions/adr/0009-deferred-product-dependent-decisions.md).
- **Server-side rendering or a Node server.** This deploys as static assets
  ([ADR-0001](docs/07-decisions/adr/0001-build-tooling-and-framework-baseline.md)).
- **Deployment pipelines.** CI validates; delivery is not configured yet.

## Backend relationship

The backend is a **Python service in a separate repository**.

```text
┌──────────────────────┐        HTTPS / JSON        ┌──────────────────────┐
│  This repository     │ ─────────────────────────▶ │  Python backend      │
│  React SPA           │ ◀───────────────────────── │  (separate repo)     │
│  static assets       │                            │  source of truth     │
└──────────────────────┘                            └──────────────────────┘
```

The frontend reaches it only through the `HttpClient` contract in `src/core/api`, implemented with
Axios ([ADR-0017](docs/07-decisions/adr/0017-axios-as-approved-http-transport.md)), configured by
`VITE_API_BASE_URL`. **No endpoints, payloads or error codes are defined yet** — the contract does
not exist. When it does, generate its types via
[ADR-0014](docs/07-decisions/adr/0014-openapi-contract-with-openapi-typescript.md).

## Architecture

The organising principle:

> Business and application logic must not become coupled to replaceable infrastructure, UI, or
> third-party libraries.

```text
Presentation      React. The only layer that knows about the UI.
      ↓
Application       Use cases over ports. Framework-free.
      ↓
Domain            Pure business rules. Imports nothing.
      ↑
Infrastructure    Adapters. Injected at the composition root, never imported by Domain.
```

Concretely:

```text
environment variables
      ↓
core/configuration  ──▶  app/config  ──▶  AppConfig (typed, validated, frozen)
                                              ↓
app/providers  ─── constructs adapters ───▶  AppServices { config, http, logger, storage }
                                              │             + QueryClient (ADR-0012) + i18n (ADR-0016)
                                              ↓
                              shared/services (React context)
                                              ↓
                       features/<capability>/ consume ports; never construct them
```

`src/app` is the **only** place that constructs concrete adapters. Everything else receives them.
That single rule is what makes the technology replaceable.

Full detail: [frontend architecture](docs/02-architecture/frontend-architecture.md).

## How do I...?

Each answer links to a short guide and a canonical, runnable example — see
[docs/05-examples](docs/05-examples/README.md) for the full set, all demonstrated with a synthetic
example, never a product entity.

| I want to…                        | Guide                                                |
| --------------------------------- | ---------------------------------------------------- |
| Make an API call                  | [HTTP / API client](docs/05-examples/http-api.md)    |
| Fetch or mutate server data       | [TanStack Query](docs/05-examples/tanstack-query.md) |
| Manage client/UI state            | [Zustand](docs/05-examples/zustand.md)               |
| Create a form                     | [Forms](docs/05-examples/forms.md)                   |
| Validate input                    | [Validation](docs/05-examples/validation.md)         |
| Handle errors                     | [Error handling](docs/05-examples/error-handling.md) |
| Log something                     | [Logging](docs/05-examples/logging.md)               |
| Add translations                  | [i18n](docs/05-examples/i18n.md)                     |
| Use OpenAPI types                 | [OpenAPI](docs/05-examples/openapi.md)               |
| Add a route or read a route param | [Routing](docs/05-examples/routing.md)               |
| Read configuration                | [Configuration](docs/05-examples/configuration.md)   |
| Persist local data                | [Storage](docs/05-examples/storage.md)               |

## Repository structure

```text
.
├── .ai/                         AI review agents (spec/architecture/impl/test/dependency/security/PR)
├── .github/
│   ├── workflows/ci.yml         PR/push CI — the same npm scripts, from a clean checkout
│   └── pull_request_template.md
├── .husky/                      pre-commit (lint-staged) + pre-push (typecheck/architecture/tests)
├── docs/                        Authoritative specifications (read these)
│   ├── 01-product/              Product status — currently: TBD
│   ├── 02-architecture/         Architecture and dependency rules
│   ├── 04-engineering/          Standards, testing, workflow, onboarding
│   ├── 05-examples/             Canonical usage pattern for every approved technology
│   ├── 06-sdd/                  Spec-driven development + AI rules
│   └── 07-decisions/adr/        Architecture Decision Records
│
├── e2e/                         Playwright end-to-end tests
├── scripts/
│   ├── verify-boundaries.js     Proves the architecture rules actually fire
│   ├── verify-dependencies.js   Fails on a prohibited direct dependency
│   └── verify-openapi.js        Regenerates + checks the OpenAPI fixture pipeline
│
├── src/
│   ├── main.tsx                 Entry point. Mounts the app; nothing else.
│   ├── app/                     Composition root
│   │   ├── config/              Typed, validated configuration
│   │   ├── providers/           Adapter construction + React/Query/i18n providers
│   │   ├── router/               Route composition
│   │   └── App.tsx
│   ├── core/                    Technical capability boundaries
│   │   ├── api/                 HttpClient contract (+ adapters/, openapi/ generated types)
│   │   ├── configuration/       The only reader of import.meta.env
│   │   ├── errors/               The single AppError model
│   │   ├── logging/              Logger contract (+ adapters/)
│   │   ├── services/             AppServices port aggregate
│   │   ├── storage/               KeyValueStorage contract (+ adapters/)
│   │   └── validation/            Validator contract (+ adapters/)
│   ├── shared/                  Product-neutral reusable code
│   ├── features/                Product capabilities — empty by design
│   └── test/                    Test fixtures, render helpers, and architecture-pattern tests
│                                 (one per approved technology — see src/test/README.md; none are
│                                 product code)
│
├── .env.example                 Documented configuration template
├── eslint.config.js             Architecture enforcement, not just style
└── setup.sh                     One-command developer setup
```

## Technology stack

Chosen for a **stable, replaceable, maintainable** foundation — not for popularity. Each significant
choice has an [ADR](docs/07-decisions/adr/README.md) recording the alternatives and the replacement
cost.

| Concern            | Choice                                         | Why                                                                                                                                        | Replacement cost           |
| ------------------ | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------- |
| UI runtime         | React 19                                       | Team/ecosystem baseline                                                                                                                    | High (framework decision)  |
| Build & dev server | Vite 8                                         | Fast, no app code imports it                                                                                                               | Low — config only          |
| Language           | TypeScript 6.0 (pinned)                        | Type-aware lint needs `<6.1`; TS 7 deferred ([ADR-0002](docs/07-decisions/adr/0002-pin-typescript-6-defer-typescript-7.md))                | Low                        |
| Routing            | React Router 8                                 | Confined to `app/router` + presentation                                                                                                    | Medium                     |
| HTTP               | **Axios** behind `HttpClient`                  | Approved transport; failures normalised to `AppError` ([ADR-0017](docs/07-decisions/adr/0017-axios-as-approved-http-transport.md))         | One adapter file           |
| Server state       | TanStack Query                                 | Caching/retry/invalidation, error model reused from `AppError` ([ADR-0012](docs/07-decisions/adr/0012-tanstack-query-for-server-state.md)) | Presentation hooks only    |
| Client state       | Zustand — vanilla store + React binding split  | Keeps `application/` framework-free ([ADR-0015](docs/07-decisions/adr/0015-zustand-for-client-state.md))                                   | Store + binding, not logic |
| Forms              | React Hook Form + Zod resolver                 | Shape validation only; business rules stay library-free ([ADR-0013](docs/07-decisions/adr/0013-react-hook-form-for-forms.md))              | Presentation only          |
| Validation         | Zod, behind `Validator`                        | Used only at IO edges; business rules use no library                                                                                       | One adapter file           |
| API contract       | OpenAPI, via `openapi-typescript` (types only) | No runtime client to compete with Axios ([ADR-0014](docs/07-decisions/adr/0014-openapi-contract-with-openapi-typescript.md))               | One generator swap         |
| i18n               | i18next + react-i18next                        | Retrofit cost is high; decided early ([ADR-0016](docs/07-decisions/adr/0016-i18next-for-internationalization.md))                          | Presentation only          |
| UI library         | **none installed**                             | Designs are TBD                                                                                                                            | —                          |
| Tests              | Vitest, Testing Library, Playwright            | Shares Vite's pipeline; user-centric queries                                                                                               | Low                        |
| Lint               | ESLint 10 + typescript-eslint + boundaries     | Enforces the architecture mechanically                                                                                                     | Config only                |
| Dead code          | Knip                                           | Unused files/exports/deps fail CI                                                                                                          | Config only                |

**Every approved technology is an explicit allowlist entry** — see
[CLAUDE.md § Approved Technology Policy](CLAUDE.md#approved-technology-policy).
`npm run verify:dependencies` fails the build on a competing package (Redux, Formik, `fetch`/`ky`,
…) added as a direct dependency.

Deliberately **absent** until a requirement justifies them: UI/design system, auth, analytics, a
feature-flag system, a date library. Each has a documented seam —
[ADR-0009](docs/07-decisions/adr/0009-deferred-product-dependent-decisions.md).

## Prerequisites

| Tool    | Version                        | Check           |
| ------- | ------------------------------ | --------------- |
| Node.js | `^20.19 \|\| ^22.13 \|\| >=24` | `node -v`       |
| npm     | `>= 10`                        | `npm -v`        |
| Git     | any recent                     | `git --version` |

`.nvmrc` pins the version this project was validated against (`nvm use`).

## Quick start

```bash
git clone <repository>
cd react-app
./setup.sh
```

Then:

```bash
npm run dev
```

You will see a placeholder page stating that the application shell is running and no product routes
are registered. **That is the expected result** — there are no approved requirements to build
against.

### What `setup.sh` does

1. Verifies Node, npm, and the supported Node version range
2. Installs dependencies (`npm ci`, falling back to `npm install` if the lockfile is out of sync)
3. Creates `.env.local` from `.env.example` — **never overwrites an existing one**
4. Optionally installs the Playwright browser (`--with-e2e`)
5. Runs formatting, lint, boundary verification, typecheck, dead-code check, tests, and a production
   build
6. Names the failing step and how to re-run it, if anything fails

It is idempotent — run it any time.

```bash
./setup.sh --skip-validation   # install + env only (fastest to a dev server)
./setup.sh --with-e2e          # also download Chromium (~150 MB)
./setup.sh --ci                # non-interactive, strict lockfile
./setup.sh --help
```

## Environment configuration

Configuration flows one way, through one boundary:

```text
.env files / CI environment → core/configuration → app/config (validated) → AppServices.config
```

- **`import.meta.env` is a lint error outside `src/core/configuration`.**
- Configuration is validated at startup and **fails fast** with a message naming the offending
  variables.
- `.env.local` is git-ignored. `.env.example` is the documented source of truth.

> ⚠️ **Every `VITE_`-prefixed variable is embedded in the JavaScript bundle and is therefore
> public.** Never put a secret, API key, or token in one.

| Variable              | Required | Default                          | Description                                           |
| --------------------- | -------- | -------------------------------- | ----------------------------------------------------- |
| `VITE_API_BASE_URL`   | **yes**  | —                                | Absolute URL of the Python backend, no trailing slash |
| `VITE_API_TIMEOUT_MS` | no       | `15000`                          | Request timeout, integer 1000–120000                  |
| `VITE_APP_ENV`        | no       | from Vite `MODE`                 | `development` \| `test` \| `production`               |
| `VITE_LOG_LEVEL`      | no       | `debug`, or `warn` in production | `debug` \| `info` \| `warn` \| `error` \| `silent`    |

Adding a variable means three changes: `.env.example`, the schema in
[`src/app/config/app-config.ts`](src/app/config/app-config.ts), and this table.

## Development commands

| Command                                     | What it does                                               |
| ------------------------------------------- | ---------------------------------------------------------- |
| `npm run dev`                               | Dev server with HMR (port 5173)                            |
| `npm run build`                             | Typecheck + production build                               |
| `npm run preview`                           | Serve the production build (port 4173)                     |
| `npm run typecheck`                         | `tsc -b` across app and tooling projects                   |
| `npm run lint` / `lint:fix`                 | ESLint, including boundary enforcement                     |
| `npm run format` / `format:check`           | Prettier                                                   |
| `npm test` / `test:watch` / `test:coverage` | Vitest                                                     |
| `npm run test:e2e`                          | Playwright (run `test:e2e:install` once first)             |
| `npm run verify:boundaries`                 | Proves the architecture rules actually fire                |
| `npm run verify:dependencies`               | Fails on a prohibited direct dependency (allowlist policy) |
| `npm run verify:architecture`               | Both of the above, combined                                |
| `npm run generate:api` / `verify:openapi`   | Regenerate / regenerate-and-check OpenAPI types            |
| `npm run deadcode`                          | Knip — unused files, exports, dependencies                 |
| **`npm run validate`**                      | **Every gate, exactly as CI runs them**                    |

Husky installs two git hooks automatically on `npm install` (`pre-commit`: lint-staged on staged
files; `pre-push`: typecheck + architecture verification + tests) — see
[development workflow §3](docs/04-engineering/development-workflow.md#3-local-git-hooks-husky).

## Testing

Four layers, described in [testing strategy](docs/04-engineering/testing-strategy.md):

| Layer       | Tool                     | Scope                                                    |
| ----------- | ------------------------ | -------------------------------------------------------- |
| Unit        | Vitest                   | Domain rules, use cases, `core/*` contracts and adapters |
| Component   | Vitest + Testing Library | Rendered behaviour from the user's perspective           |
| Integration | Vitest + Testing Library | A feature slice with fake ports                          |
| E2E         | Playwright               | Critical paths through the production build              |

Principles: test **behaviour and contracts, not implementation**; prefer hand-written fakes over
module mocks (the architecture makes ports trivially fakeable); query by accessible role or label.
There is no coverage percentage gate — coverage is reported to find untested areas, not to be gamed.

```bash
npm test                  # unit + component
npm run test:e2e:install  # once: download Chromium
npm run test:e2e          # end-to-end against the production build
```

## Production build

```bash
npm run build     # typecheck, then bundle to dist/
npm run preview   # verify the built output locally
```

Output is **static assets** — no server runtime required. Source maps are emitted for debuggability;
serve them to your error-reporting tool rather than to the public if that becomes a concern.

## Architectural rules

The rules that matter most. All are enforced by `npm run lint` / `npm run verify:architecture`:

1. **`src/app` is the only place that constructs adapters.** Everything else receives ports.
2. **Feature `domain/` imports nothing** — not React, not `core/`, not a single third-party package.
3. **Feature `application/` and `infrastructure/` import no third-party packages** either (one
   narrow exception: `zustand/vanilla` in `application/`, which has no React dependency). They stay
   framework-free so business logic survives technology change. Test files are the other exception —
   they may import a test framework, and nothing may import a test file.
4. **A feature's `index.ts` is its only public surface.** Deep imports into another feature fail
   lint.
5. **`presentation/` never imports `infrastructure/`.** Wiring is composed, not imported.
6. **`core/` never imports `features/` or `shared/`,** and never contains business rules or any
   framework-coupled package (`zustand`, `react-hook-form`, `i18next`, `@tanstack/react-query`).
7. **`fetch`/`axios` are banned** outside `src/core/api/adapters`.
8. **`localStorage`/`sessionStorage` are banned** outside `src/core/storage/adapters`.
9. **`console` is banned** outside `src/core/logging/adapters`.
10. **`import.meta.env` is banned** outside `src/core/configuration`; **`zod` is banned** outside
    the validation adapter, `src/app/config`, and feature `presentation/` (the React Hook Form
    resolver exception, ADR-0013).
11. **A prohibited competing dependency fails the build even if never imported** —
    `npm run verify:dependencies` reads `package.json` directly (Redux, Formik, `ky`, …).

`npm run verify:boundaries` writes temporary fixture features, asserts each of these violations is
reported _and_ that well-formed code is not, then deletes them. A boundary config that silently
stops matching looks exactly like a clean codebase — this is what prevents that.

## Dependency rules

Full matrix: [dependency rules](docs/02-architecture/dependency-rules.md).

Adding a dependency requires answering, in the PR description: what responsibility it owns, why the
platform is insufficient, how hard replacement is, whether it leaks into business logic, its
maintenance status, and whether the abstraction is worth its complexity. Significant choices get an
ADR.

**Abstract selectively.** A boundary is justified when the dependency is likely to change _and_
would otherwise leak into application logic. We deliberately did _not_ wrap React, React Router, or
platform primitives — a wrapper there would be pure cost.

### The replaceability test

| Replace…                                                                                                                                         | What changes                                                          | Business logic affected                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- | ---------------------------------------------------------- |
| Axios → any HTTP client (already demonstrated once: `fetch` → Axios, [ADR-0017](docs/07-decisions/adr/0017-axios-as-approved-http-transport.md)) | one adapter + one line in `app/providers`                             | none                                                       |
| Zod → another validator                                                                                                                          | one adapter (~40 lines)                                               | none                                                       |
| Console → hosted logging                                                                                                                         | one adapter + one line                                                | none                                                       |
| `localStorage` → IndexedDB                                                                                                                       | one adapter + one line                                                | none                                                       |
| TanStack Query → another server-state library                                                                                                    | presentation hooks + composition-root factory                         | none — `application/` functions never imported it          |
| Zustand → another client-state library                                                                                                           | vanilla store + React binding change; store's own data/actions do not | none                                                       |
| React Hook Form → another form library                                                                                                           | presentation components only                                          | none — business rules never imported it                    |
| `openapi-typescript` → another generator                                                                                                         | one command; adapters re-run generation                               | none — declared app-facing types are what adapters consume |
| i18next → another i18n library                                                                                                                   | factory + resource files + `t()` call sites                           | none — domain/application never imported it                |
| Add/replace a UI library                                                                                                                         | `shared/components` + theme provider                                  | none                                                       |
| React → another framework                                                                                                                        | presentation layer (a rewrite)                                        | domain/application survive                                 |

## Spec-driven development

```text
Requirement → Specification → Architecture decision → Implementation plan
    → Implementation → Automated validation → AI review → Human review → Merge
```

**No specification → no implementation.** If requirements are incomplete, the correct output is a
precise question, not a plausible guess. See
[specification workflow](docs/06-sdd/specification-workflow.md).

## AI-assisted development

This project is developed heavily with Claude Code and Cursor. [`CLAUDE.md`](CLAUDE.md) and
[`.cursor/rules/architecture.mdc`](.cursor/rules/architecture.mdc) point agents at the authoritative
documents; [AI development rules](docs/06-sdd/ai-development-rules.md) is binding.

The two rules that override everything else:

1. **Never invent product requirements.** There is no PRD/BRD.
2. **Architecture documents are authoritative.** When training data or a popular tutorial disagrees,
   the documents win.

A third rule governs technology choice specifically: for a concern the
[allowlist](CLAUDE.md#approved-technology-policy) already covers (server state, client state, forms,
validation, API contracts, HTTP, i18n, routing, testing), **use the approved technology — research
how, never research-and-replace.** If it genuinely cannot satisfy a requirement, the correct
response is to stop and report the limitation, not to substitute something else quietly.

AI-generated code is reviewed to exactly the same standard as human-written code. "An AI wrote it"
justifies nothing.

Seven specialized review agents (specification, architecture, implementation, test, dependency,
security, and an aggregating PR review) live in [`.ai/`](.ai/README.md), with their output format,
authority boundaries, and mandatory-vs-optional guidance. None of them replace human PR approval.

## Contribution workflow

1. Branch: `<type>/<short-description>` (`feat/`, `fix/`, `chore/`, `docs/`, `refactor/`, `test/`).
2. Confirm a specification exists, or that the change is mechanical.
3. Implement with tests. Domain and application logic need no DOM to test.
4. `npm run validate` — the same gates CI runs. Husky's `pre-commit`/`pre-push` already ran a fast
   subset of this automatically as you committed and pushed.
5. Run the relevant [`.ai/` review agents](.ai/README.md) for a change of this size.
6. Open a PR — the [template](.github/pull_request_template.md) fills in automatically — against the
   [checklist](docs/04-engineering/development-workflow.md#6-pull-request-checklist).
7. CI (`.github/workflows/ci.yml`) runs from a clean checkout; human review is mandatory regardless
   of how clean CI or the AI review came back.

CI runs on every push and pull request: install → OpenAPI → format → lint → boundaries → dependency
policy → types → dead code → tests + coverage → build → E2E. Every gate is blocking.

## Troubleshooting

| Symptom                                               | Cause                                   | Fix                                                                                                                  |
| ----------------------------------------------------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `./setup.sh: Permission denied`                       | Executable bit lost                     | `chmod +x setup.sh`                                                                                                  |
| `EBADENGINE` on install                               | Node outside the supported range        | `nvm use`, then `./setup.sh`                                                                                         |
| `boundaries/dependencies` lint error                  | Import crosses a forbidden edge         | Read [the matrix](docs/02-architecture/dependency-rules.md#3-layer-dependency-matrix). Fix the design, not the rule. |
| `no-restricted-globals: fetch`                        | Network call outside the API adapter    | Use `AppServices.http`                                                                                               |
| `no-restricted-syntax: import.meta.env`               | Environment read outside its module     | Add it to `src/app/config` and read `AppServices.config`                                                             |
| `Invalid application configuration` at boot           | Missing/malformed env var               | The error names the variables; compare `.env.local` with `.env.example`                                              |
| `useServices() was called outside <ServicesProvider>` | Component rendered outside the provider | Render within `AppProviders`, or use `renderWithProviders` in tests                                                  |
| Playwright "browser not installed"                    | Chromium not downloaded                 | `npm run test:e2e:install`                                                                                           |
| Editor resolves `@/…` but `tsc -b` fails              | Stale build info                        | `rm -rf node_modules/.tmp && npm run typecheck`                                                                      |
| `verify:boundaries` fails after a folder rename       | Element patterns no longer match        | Update `elements` in `eslint.config.js` **and** the dependency-rules doc                                             |

## Documentation index

| Document                                                               | Read it when                     |
| ---------------------------------------------------------------------- | -------------------------------- |
| [Product status](docs/01-product/product-status.md)                    | **First. Always.**               |
| [Frontend architecture](docs/02-architecture/frontend-architecture.md) | Understanding the layers         |
| [Dependency rules](docs/02-architecture/dependency-rules.md)           | Deciding what may import what    |
| [Reference examples](docs/05-examples/README.md)                       | "How do I do X in this project?" |
| [Coding standards](docs/04-engineering/coding-standards.md)            | Writing code                     |
| [Testing strategy](docs/04-engineering/testing-strategy.md)            | Writing tests                    |
| [Development workflow](docs/04-engineering/development-workflow.md)    | Opening a PR                     |
| [Onboarding](docs/04-engineering/onboarding.md)                        | Joining the project              |
| [Specification workflow](docs/06-sdd/specification-workflow.md)        | Starting product work            |
| [AI development rules](docs/06-sdd/ai-development-rules.md)            | Using Claude/Cursor here         |
| [AI agent system](.ai/README.md)                                       | Reviewing a PR, picking an agent |
| [ADRs](docs/07-decisions/adr/README.md)                                | Asking "why is it like this?"    |

---

**Status:** Engineering foundation v0.1, with reference implementations and engineering automation
(Husky hooks, PR CI, `.ai/` review agents). No product functionality. Awaiting PRD/BRD and the
backend API contract.
