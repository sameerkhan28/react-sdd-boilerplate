# Features

**This directory is intentionally empty of code.**

No product requirements have been approved, so there are no features to build. See
[product status](../../docs/01-product/product-status.md). Do not add a placeholder or example
feature here — placeholders become architecture nobody agreed to.

## Structure of a feature

```text
features/<capability>/
├── domain/           Pure business rules and types. Imports nothing.
├── application/      Use cases, ports, and query-key factories. Framework-free.
│   └── state/        Zustand vanilla stores, if this feature has client state (ADR-0015).
├── infrastructure/   Adapters implementing this feature's ports over core/*.
├── presentation/     React components, hooks (useQuery/useMutation, useStore, useForm), routes.
└── index.ts          The feature's public API. The only importable file.
```

**Create only the segments you actually need.** A presentation-only capability has a `presentation/`
folder and nothing else. Empty segments are noise.

## Rules (enforced by lint)

| Segment           | May import                                                                                                                                                                                                                                           |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `domain/`         | its own `domain/` — nothing else, no third-party packages at all (see note on tests below)                                                                                                                                                           |
| `application/`    | own `domain`/`application`, `@/core/*` contracts, `@/shared/*`, other features' public APIs, and specifically `zustand/vanilla` (ADR-0015)                                                                                                           |
| `infrastructure/` | own `domain`/`application`, `@/core/*` contracts, `@/shared/*`                                                                                                                                                                                       |
| `presentation/`   | own `domain`/`application`/`presentation`, `@/core/*`, `@/shared/*`, other features' public APIs, plus any approved UI-facing library (React Hook Form, `zod` for its resolver, `zustand/react`, `i18next`/`react-i18next`, `@tanstack/react-query`) |
| `index.ts`        | own segments, `@/core/*`, `@/shared/*`                                                                                                                                                                                                               |

Also enforced:

- Nothing outside a feature may import anything but its `index.ts`.
- No segment may import `@/core/*/adapters` — only the composition root (`src/app/`) constructs
  concrete adapters (Axios included, ADR-0017).
- `domain/`, `application/` and `infrastructure/` **production** code may not import third-party
  packages, including React — with the one exception above (`zustand/vanilla` in `application/`; its
  React-bound sibling `zustand`/`zustand/react` is still banned there).
- A colocated test file (`*.test.ts(x)`) _may_ import its test framework and `@/test/**` fixtures —
  otherwise these layers could not be unit-tested at all. Production code may never import a test
  file; shared fixtures belong in `src/test/`.
- Every import above is an **approved technology** (CLAUDE.md § Approved Technology Policy). Do not
  substitute a competing library for a concern the allowlist already decided.

## Building one, once a specification exists

1. Confirm an approved specification exists
   ([specification workflow](../../docs/06-sdd/specification-workflow.md)).
2. `domain/` first: business rules as pure functions, with tests. No DOM needed.
3. `application/`: use cases that take ports as parameters; declare the ports this feature needs as
   interfaces.
4. `infrastructure/`: implement those ports using `@/core/api`, `@/core/storage`.
5. `presentation/`: components and hooks. Hooks are the seam — components never perform IO.
6. `index.ts`: export the deliberate public API, including any routes.
7. Register routes in [`src/app/router/routes.tsx`](../app/router/routes.tsx).

See
[frontend architecture §6](../../docs/02-architecture/frontend-architecture.md#6-feature-architecture).
