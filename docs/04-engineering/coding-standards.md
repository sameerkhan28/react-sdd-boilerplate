# Coding Standards

- **Status:** Authoritative.
- **Last reviewed:** 2026-08-11

Standards exist to reduce review friction and keep the architecture intact. Anything mechanically
checkable is checked mechanically — the rules below are the ones that need human judgement.

---

## 1. TypeScript

Strict mode is on, plus the checks that catch real bugs:

| Option                                  | Why                                                                    |
| --------------------------------------- | ---------------------------------------------------------------------- |
| `strict`                                | Baseline. Non-negotiable.                                              |
| `noUncheckedIndexedAccess`              | `arr[i]` is `T \| undefined`. Prevents a whole class of runtime crash. |
| `exactOptionalPropertyTypes`            | `{ a?: string }` ≠ `{ a: undefined }`. Keeps optionality honest.       |
| `noImplicitOverride`                    | Explicit `override` keyword.                                           |
| `noFallthroughCasesInSwitch`            | Catches missing `break`.                                               |
| `noUnusedLocals` / `noUnusedParameters` | Dead code is a defect.                                                 |
| `verbatimModuleSyntax`                  | Forces `import type`; keeps runtime imports explicit.                  |
| `erasableSyntaxOnly`                    | No enums/namespaces/parameter properties — keeps types erasable.       |
| `isolatedModules`                       | Every file transpiles independently (required by the bundler).         |

Rules:

- **`any` is banned.** Use `unknown` at boundaries and narrow. If you genuinely need an escape
  hatch, it needs a comment explaining why and a linked issue.
- **No non-null assertions (`!`)** except in tests and where a type-level invariant is proven
  immediately above. Prefer narrowing.
- **No type assertions to silence errors.** `as` is acceptable for genuine narrowing at IO
  boundaries where a validator has already proven the shape.
- **Declare domain types; do not infer them from schemas.** `z.infer` in domain code is a boundary
  violation (see
  [dependency rules §5](../02-architecture/dependency-rules.md#5-forms-and-validation)).
- **Prefer `type` for unions and object shapes; `interface` for ports** that others implement.
- **Prefer `readonly`** for arrays and object properties that are not meant to mutate.
- **Exhaustive switches** over discriminated unions, with a `never` check in the default branch.

## 2. Naming and files

| Thing                           | Convention                        | Example                  |
| ------------------------------- | --------------------------------- | ------------------------ |
| Files (non-component)           | `kebab-case.ts`                   | `fetch-http-client.ts`   |
| React component files           | `PascalCase.tsx`                  | `ErrorBoundary.tsx`      |
| Directories                     | `kebab-case`                      | `core/api/adapters`      |
| Components, classes, types      | `PascalCase`                      | `HttpClient`, `AppError` |
| Functions, variables            | `camelCase`                       | `toAppError`             |
| Constants (module-level, fixed) | `SCREAMING_SNAKE_CASE`            | `DEFAULT_TIMEOUT_MS`     |
| Hooks                           | `useThing`                        | `useServices`            |
| Factories                       | `createThing`                     | `createFetchHttpClient`  |
| Type guards                     | `isThing`                         | `isAppError`             |
| Tests                           | `<subject>.test.ts(x)`, colocated | `to-app-error.test.ts`   |
| E2E tests                       | `e2e/*.spec.ts`                   | `e2e/smoke.spec.ts`      |

Naming rules:

- **Name for the concept, not the technology.** `HttpClient`, not `AxiosService`. `logger`, not
  `sentryClient`. When the technology changes, the name should still be correct.
- **No `utils.ts` / `helpers.ts` / `common.ts` grab-bag files.** Name the module after what it does:
  `format-bytes.ts`.
- **No `I` prefix on interfaces**, no `Impl` suffix on classes.
- **Booleans read as assertions:** `isLoading`, `hasAccess`, `canRetry`.

## 3. Imports

Order (enforced by convention, checked in review):

```ts
import { useEffect } from 'react' // 1. external packages

import { toAppError } from '@/core/errors' // 2. internal, via @/ alias

import { formatIssue } from './format-issue' // 3. relative, same module only
```

- **Use the `@/` alias** for anything outside the current module. Relative imports are for siblings
  and children only.
- **`../..` that escapes the current module is banned.** It hides boundary violations.
- **Import a feature only through its `index.ts`.** Deep imports into another feature are a lint
  error.
- **Use `import type`** for type-only imports (`verbatimModuleSyntax` enforces this).
- **No default exports**, except where a framework requires them (route lazy modules). Named exports
  are greppable and rename-safe.
- **No barrel file inside a module** other than the module's own public `index.ts`. Barrels that
  re-export everything defeat tree-shaking and hide cycles.

## 4. Functions and modules

- **One responsibility per module.** If a file needs "and" to describe it, split it.
- **Prefer pure functions.** Push IO to the edges; keep the middle testable.
- **Dependencies are parameters**, not module-level singletons. A function that needs a logger takes
  a logger. This is what makes the architecture testable without mocks-of-modules.
- **No module-level side effects** other than in `main.tsx`. Importing a module must not start a
  timer, read storage, or hit the network.
- **Return values over exceptions for expected failures.** Use `ValidationResult` / explicit error
  returns for outcomes that are part of normal flow. Throw `AppError` for genuinely exceptional
  conditions.
- **Never swallow an error.** Handle it, wrap it with `toAppError`, or let it propagate.

## 5. React

- **Function components only.** The one class component permitted is `ErrorBoundary` (React provides
  no hook equivalent).
- **Components render; they do not orchestrate.** No HTTP, no storage, no business rules in a
  component body. If a component is longer than a screenful and mixes concerns, extract a hook.
- **Custom hooks are the seam** between presentation and application logic. Presentation calls
  `useSomething()`; what backs it is an implementation detail.
- **Keys must be stable identifiers**, never array indices for dynamic lists.
- **`useEffect` is for synchronising with external systems**, not for deriving state. Derived values
  are computed during render.
- **Accessibility is not optional:** semantic elements, labelled controls, keyboard reachability,
  visible focus. The formal conformance target is [TBD](../01-product/product-status.md).

## 6. Comments

- Comment **why**, not what. The code says what.
- Document non-obvious trade-offs, invariants, and links to specs or ADRs.
- No commented-out code — that is what version control is for.
- No decorative banners or redundant JSDoc that restates the signature.
- Public contracts (`core/*/index.ts`, feature `index.ts`) carry a short doc comment describing the
  contract and its guarantees.

## 7. Formatting

Prettier owns formatting entirely; ESLint does not fight it (`eslint-config-prettier`). Settings
live in `.prettierrc.json`. Do not hand-format; run `npm run format`.

## 8. Error handling

- Convert unknown errors at the boundary: `toAppError(cause)`.
- Branch on `AppError.kind`, never on a vendor error shape or a raw status code in feature code.
- Log with context (`logger.error(message, { ... })`); never `console.*`.
- Never log secrets, tokens, or personal data.

## 9. Testing

Every behaviour change ships with tests. See [testing strategy](./testing-strategy.md).

## 10. What lint will reject

The rule set is deliberately small. Beyond boundaries and type safety, the notable ones:

- `@typescript-eslint/no-floating-promises` — unhandled async is a real defect class.
- `@typescript-eslint/no-misused-promises` — async handlers passed where void is expected.
- `@typescript-eslint/switch-exhaustiveness-check` — new union members must be handled.
- `no-console`, restricted globals/imports — see
  [dependency rules §4](../02-architecture/dependency-rules.md#4-banned-direct-usages).
- `react-hooks/*` — hook correctness.

Stylistic rules that Prettier already handles, or that merely express taste, are intentionally not
enabled.
