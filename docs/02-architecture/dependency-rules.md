# Dependency Rules

- **Status:** Authoritative. Violations fail CI.
- **Last reviewed:** 2026-08-11
- **Enforced by:** `eslint.config.js` (`eslint-plugin-boundaries`, `no-restricted-imports`,
  `no-restricted-globals`, `no-restricted-syntax`), `tsconfig`, `knip`.

---

## 1. Stable concepts vs replaceable implementations

We separate **what the application needs** from **what currently provides it**.

| Stable concept (application depends on this) | Today's implementation (replaceable)                     | Boundary                                             |
| -------------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------- |
| HTTP request/response                        | Axios (ADR-0017)                                         | `core/api`                                           |
| Validation                                   | Zod                                                      | `core/validation`                                    |
| Persistence                                  | `localStorage`                                           | `core/storage`                                       |
| Logging                                      | `console`                                                | `core/logging`                                       |
| Configuration                                | `import.meta.env`                                        | `core/configuration`                                 |
| Error model                                  | — (ours)                                                 | `core/errors`                                        |
| Routing                                      | React Router                                             | `app/router`                                         |
| Rendering                                    | React                                                    | Presentation layer only                              |
| API contract (types)                         | OpenAPI, via `openapi-typescript` (ADR-0014)             | `core/api/openapi` (generated types only)            |
| Server state / caching                       | TanStack Query (ADR-0012)                                | Feature `presentation/` hooks over `application/`    |
| Client / application state                   | Zustand — vanilla store + React binding split (ADR-0015) | Feature `application/state/` + `presentation/`       |
| Form submission                              | React Hook Form (ADR-0013)                               | Feature `presentation/`                              |
| Internationalization                         | i18next + react-i18next (ADR-0016)                       | Presentation layer only; `app/providers` composition |
| Analytics                                    | _not selected_                                           | future `core/analytics`                              |
| Notifications                                | _not selected_                                           | future `core/notifications`                          |
| Authentication / authorization               | _not selected_                                           | future `core/auth`                                   |

The left column is allowed to appear in application and business code. The right column is not.

## 2. When to create an abstraction

Create one only when **at least two** of the following hold:

1. The dependency is genuinely likely to change.
2. The dependency would otherwise leak into business or application logic.
3. The abstraction materially improves testability.
4. The boundary protects a significant architectural concern.

**Do not wrap a third-party function just to wrap it.** A one-line pass-through wrapper adds
indirection, hides upstream types, and buys nothing. Examples of abstractions we deliberately **did
not** create:

- No wrapper around React itself — React _is_ the presentation layer; replacing it is a rewrite, not
  a swap.
- No wrapper around React Router — routing is confined to `app/router` and feature route exports; a
  wrapper would duplicate the router's API with no benefit.
- No wrapper around `Array`, `Object`, `Intl`, `URL` or other platform primitives.
- No repository/service base classes, factories, or generic `BaseService` hierarchy.

## 3. Layer dependency matrix

`✔` allowed, `✘` forbidden (lint error).

| From ↓ / To →               | `root` | `app` | `core` | `core/*/adapters` | `shared` | `test` | own feature                                 | other feature (public API) | other feature internals |
| --------------------------- | ------ | ----- | ------ | ----------------- | -------- | ------ | ------------------------------------------- | -------------------------- | ----------------------- |
| `root` (`src/main.tsx`)     | –      | ✔     | ✘      | ✘                 | ✘        | ✘      | ✘                                           | ✘                          | ✘                       |
| `app/**`                    | ✘      | ✔     | ✔      | ✔                 | ✔        | ✘      | –                                           | ✔                          | ✘                       |
| `core/**`                   | ✘      | ✘     | ✔      | ✘                 | ✘        | ✘      | ✘                                           | ✘                          | ✘                       |
| `core/*/adapters/**`        | ✘      | ✘     | ✔      | ✔                 | ✘        | ✘      | ✘                                           | ✘                          | ✘                       |
| `shared/**`                 | ✘      | ✘     | ✔      | ✘                 | ✔        | ✘      | ✘                                           | ✘                          | ✘                       |
| `test/**` (fixtures)        | ✘      | ✔     | ✔      | ✔                 | ✔        | ✔      | ✔                                           | ✔                          | ✔                       |
| feature `domain/**`         | ✘      | ✘     | ✘      | ✘                 | ✘        | ✘      | own `domain` only                           | ✘                          | ✘                       |
| feature `application/**`    | ✘      | ✘     | ✔      | ✘                 | ✔        | ✘      | own `domain`, `application`                 | ✔                          | ✘                       |
| feature `infrastructure/**` | ✘      | ✘     | ✔      | ✘                 | ✔        | ✘      | own `domain`, `application`                 | ✘                          | ✘                       |
| feature `presentation/**`   | ✘      | ✘     | ✔      | ✘                 | ✔        | ✘      | own `domain`, `application`, `presentation` | ✔                          | ✘                       |
| feature `index.ts`          | ✘      | ✘     | ✔      | ✘                 | ✔        | ✘      | own segments                                | ✘                          | ✘                       |
| **any `*.test.ts(x)`**      | ✘      | ✘     | ✔      | ✔                 | ✔        | ✔      | as its layer, plus the above                | ✔                          | ✘                       |

Elements are classified by path. `root` is the catch-all for files directly under `src/`
(`main.tsx`, `vite-env.d.ts`); `test` is `src/test/**`, the shared fixtures and render helpers.
Everything above `✔` for `core`, `shared` and `feature` means **through the public `index.ts` only**
— a deep import into any of them is a lint error.

### Test files

A file matching `**/*.test.{ts,tsx}` keeps its layer's rules and gains exactly two additional
permissions:

1. it may import third-party packages (its test framework and testing utilities), and
2. it may import `src/test/**` fixtures and `core/*/adapters` concretes.

Without (1), the framework-free layers could not be unit-tested at all, because `vitest` is a
third-party package — which would defeat the purpose of keeping them framework-free. The exception
is scoped to the `test` file category, so **production** code in `domain/`, `application/` and
`infrastructure/` keeps the full third-party ban. Both directions are pinned by fixtures in
`npm run verify:boundaries`.

Key consequences:

- **`core` never imports `features` or `shared`.** Infrastructure knows nothing about product.
- **`core/*/adapters` is importable only from `app/**`.** Application code receives ports; it never
  constructs concretes.
- **Feature `domain` imports nothing but its own domain.** Not React, not `core`, not `shared`.
- **Feature `presentation` never imports `infrastructure`.** Wiring happens at the feature's
  composition point (its `index.ts` or a provider in `app/`).
- **Cross-feature access is public-API-only**, and only when a real dependency exists.

## 4. Banned direct usages

Enforced by lint. Each is allowed **only** inside its owning module.

| Banned identifier / syntax                                                                                                                                     | Allowed only in                                                                                                                             | Use instead                        |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| `import.meta.env`, `process.env`                                                                                                                               | `src/core/configuration/**`                                                                                                                 | `AppServices.config`               |
| `fetch`, `XMLHttpRequest`, `axios`                                                                                                                             | `src/core/api/adapters/**`                                                                                                                  | `AppServices.http`                 |
| `localStorage`, `sessionStorage`                                                                                                                               | `src/core/storage/adapters/**`                                                                                                              | `AppServices.storage`              |
| `console.*`                                                                                                                                                    | `src/core/logging/adapters/**`                                                                                                              | `AppServices.logger`               |
| `zod`                                                                                                                                                          | `src/core/validation/adapters/**`, `src/app/config/**`, feature `presentation/**` (RHF resolver, ADR-0013)                                  | `Validator` from `core/validation` |
| `react`, `react-dom`, `react-router`, `zustand`/`zustand/react`, `react-hook-form`, `@hookform/resolvers`, `i18next`, `react-i18next`, `@tanstack/react-query` | everywhere **except** `src/core/**` and feature `domain`/`application`/`infrastructure`                                                     | — (keep logic framework-free)      |
| `zustand/vanilla`                                                                                                                                              | everywhere except `src/core/**`, feature `domain/**`, feature `infrastructure/**`                                                           | feature `application/state/`       |
| **any** third-party package                                                                                                                                    | forbidden in **production** code under feature `domain/`/`application/`/`infrastructure/` (test files may import a test framework — see §3) | ports and plain TypeScript         |
| Importing a test file (`*.test.ts(x)`)                                                                                                                         | nowhere — it would bundle the test framework and bypass the third-party ban                                                                 | shared fixtures in `src/test/**`   |
| Deep relative escapes (`../../`) crossing a module boundary                                                                                                    | nowhere                                                                                                                                     | `@/` path alias                    |

`process.env` is additionally allowed in Node-side tooling files (`vite.config.ts`,
`playwright.config.ts`, `eslint.config.js`), which are not part of the browser bundle.

## 5. Forms and validation

This is the boundary most commonly violated in React codebases, so it is spelled out.

### The rule

**A business rule must be expressible, and testable, without any form or schema library.**

```text
Domain rule            pure function: (value) => ValidationIssue[]
        ↓
Validator contract     core/validation — ours, framework-free
        ↓  implemented by
Adapter                Zod today (core/validation/adapters)
        ↓  consumed by
Form binding           presentation only; form library is a view concern
```

### What that means in practice

| Concern                                                          | Lives in                                  | May use                   |
| ---------------------------------------------------------------- | ----------------------------------------- | ------------------------- |
| "This value is invalid because _of a business reason_"           | feature `domain/`                         | Plain TypeScript only     |
| "Parse this untrusted input into a typed value"                  | feature `infrastructure/` or `app/config` | `Validator` (Zod adapter) |
| "Show the error next to the field, disable submit while pending" | feature `presentation/`                   | Any form library          |

### Forbidden

- Business rules written as Zod refinements or `superRefine` chains.
- Domain types derived via `z.infer` — domain types are declared, not inferred from a schema.
- Application logic accepting `FieldErrors`, `Control`, `UseFormReturn`, `ZodError`, or any other
  library type in its signature.
- Validation logic living inside a component.

### Replacement test

Replacing Zod means writing one new adapter in `core/validation/adapters` (~40 lines). Replacing the
form library means changing components only. **No domain or application code changes in either
case.**

## 6. Third-party dependency policy

Adding a runtime dependency requires answering, in the PR description:

1. What responsibility does it own, and which stable concept does it implement?
2. Why is the platform (or existing code) insufficient?
3. How hard is replacement, and what is the seam?
4. Does it leak into business/application logic? If yes, what boundary prevents that?
5. Is it actively maintained? Bundle-size and transitive-dependency cost?
6. Is the abstraction worth its complexity, per §2?

Significant choices are recorded as an [ADR](../07-decisions/adr/README.md).

Additional standing rules:

- **Prefer the platform.** `URL`, `Intl`, `AbortController`, `structuredClone`, `crypto.randomUUID`
  over libraries, unless an approved technology already owns the concern (see below).
- **A concern the technology allowlist already covers is not a free choice.** Server state, client
  state, forms, validation, API contracts, HTTP, i18n, routing, and E2E each have a decided,
  approved technology — see
  [CLAUDE.md § Approved Technology Policy](../../CLAUDE.md#approved-technology-policy) and ADRs
  0005–0017. The six questions above still apply to _new_ concerns the allowlist does not name; they
  do not reopen a concern it already decided.
- **No dependency may be imported by feature `domain/` code.** No exceptions.
- **Unused dependencies are a defect** — `npm run deadcode` (knip) fails CI on them.
- **A prohibited competing dependency is a defect, even if never imported.**
  `npm run verify:dependencies` fails on a banned package's mere presence in `package.json` — an
  ESLint-only check cannot see a dependency that was added but never imported.

## 7. Shared code rules

Code may live in `shared/` only if **all three** hold:

1. **Genuinely reusable** — used by, or clearly needed by, more than one feature for the same
   reason. Two call sites that happen to look alike is not reuse.
2. **Stable** — its contract is not expected to churn with product decisions.
3. **Unowned** — no single feature is its natural owner.

And it must never contain product-specific business logic, product vocabulary, or feature-specific
state.

**Default to feature ownership.** Duplication across two features is cheaper than a premature shared
abstraction that must later be un-shared. Promote to `shared/` on the _third_ use, or when a genuine
platform concern appears.

`shared/` may import `core/`. It may never import `features/` or `app/`.

## 8. Enforcement

| Rule                                        | Mechanism                                                               | Command                       |
| ------------------------------------------- | ----------------------------------------------------------------------- | ----------------------------- |
| Layer/feature boundaries                    | `boundaries/dependencies` (allow-list policies)                         | `npm run lint`                |
| Feature/module public API only              | `fileInternalPath: 'index.ts'` in those policies                        | `npm run lint`                |
| Every file under `src/` is classified       | `boundaries/no-unknown-files`                                           | `npm run lint`                |
| Unreferenced new files                      | `knip`                                                                  | `npm run deadcode`            |
| Third-party bans per layer                  | `boundaries/dependencies` (`checkAllOrigins`) + `no-restricted-imports` | `npm run lint`                |
| Banned globals and syntax                   | `no-restricted-globals`, `no-restricted-syntax`                         | `npm run lint`                |
| **That the rules above actually fire**      | fixture-based verification                                              | `npm run verify:boundaries`   |
| No prohibited direct dependency (allowlist) | reads `package.json`, not source imports                                | `npm run verify:dependencies` |
| Boundaries + dependency policy together     | umbrella command                                                        | `npm run verify:architecture` |
| Generated OpenAPI types stay current        | regenerates + checks structure                                          | `npm run verify:openapi`      |
| No unused files/exports/deps                | `knip`                                                                  | `npm run deadcode`            |
| Type safety                                 | `tsc -b` (strict)                                                       | `npm run typecheck`           |
| All of the above                            | CI                                                                      | `npm run validate`            |

`npm run verify:boundaries` exists because the boundary configuration's worst failure mode is
silent: if a path pattern stops matching, every lint run stays green while the architecture erodes.
The script writes temporary fixture features, asserts that each documented violation is reported
_and_ that well-formed code is not, then deletes them.

### What happens to a brand-new top-level folder

`src/` has a catch-all element, `root`, so a new folder such as `src/widgets/` is _classified_
rather than reported by `no-unknown-files`. It is still contained, by two independent rules:

- `root` may import only `app`, so the folder's first import of anything else fails the lint; and
- nothing may import `root`, so no existing code can start depending on it.

A folder that imports nothing and is imported by nothing is dead code, which `npm run deadcode`
reports. Classify new top-level directories explicitly in `eslint.config.js` rather than relying on
this containment.

The rule set is expressed entirely as **positive allow policies**: the rule's default is `disallow`,
and in this plugin a matching `allow` anywhere wins over any `disallow`. A permission that is not
written in `eslint.config.js` therefore does not exist.

Boundary violations are **errors**, never warnings. If a rule is genuinely wrong, change the rule in
a PR that explains why — do not add an inline disable. Inline disables of `boundaries/*` require an
architecture review and a comment linking to the justification.
