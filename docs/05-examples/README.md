# Reference Examples — "How do I...?"

- **Status:** Reference guide. Not authoritative on its own — each page defers to the architecture
  document and ADR it links to.
- **Last reviewed:** 2026-08-12
- **Audience:** a developer (or an AI agent) who knows _what_ they want to build and needs to know
  _where the code goes and what it looks like_, without re-deriving it from `core/` and the ADRs.

---

## What this is

Foundation v0.1 ([docs/01-product/product-status.md](../01-product/product-status.md)) proves the
architecture holds. This directory proves **how to use it**: one page per approved technology, each
pointing at a small, runnable, non-product example that actually compiles, typechecks, lints clean,
and passes `npm test` today.

**None of the linked code is a product feature.** Every example uses a synthetic "probe" or
"booking" stand-in precisely so it cannot be mistaken for real product behaviour — see
[product status](../01-product/product-status.md) and
[CLAUDE.md](../../CLAUDE.md#the-two-rules-that-override-everything-else). If you came here looking
for how to build a real screen or endpoint: there isn't one yet, and inventing one is the one thing
this repository asks you not to do.

## Where the examples live

Every example is a test file under [`src/test/`](../../src/test/), named
`<topic>-pattern.test.{ts,tsx}`. They are tests, not a separate "docs sandbox" — that is deliberate:

- They run under `npm test`, so they cannot silently drift from the code they demonstrate.
- They typecheck and lint under the same rules as production code.
- `npm run verify:boundaries` / `verify:dependencies` cover them like anything else under `src/`.
- Deleting one leaves nothing else broken — they compose the same public contracts a real feature
  would, and nothing imports them back.

See [`src/test/README.md`](../../src/test/README.md) for the full index and the convention itself.

## How do I...?

| I want to…                        | Read                                  | Canonical example                                                                     |
| --------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------- |
| Call the backend                  | [HTTP / API client](./http-api.md)    | [`http-pattern.test.ts`](../../src/test/http-pattern.test.ts)                         |
| Fetch or mutate server data       | [TanStack Query](./tanstack-query.md) | [`tanstack-query-pattern.test.tsx`](../../src/test/tanstack-query-pattern.test.tsx)   |
| Manage client/UI state            | [Zustand](./zustand.md)               | [`zustand-pattern.test.tsx`](../../src/test/zustand-pattern.test.tsx)                 |
| Build a form                      | [Forms](./forms.md)                   | [`react-hook-form-pattern.test.tsx`](../../src/test/react-hook-form-pattern.test.tsx) |
| Validate untrusted input          | [Validation](./validation.md)         | [`validation-pattern.test.ts`](../../src/test/validation-pattern.test.ts)             |
| Log something                     | [Logging](./logging.md)               | [`logging-pattern.test.ts`](../../src/test/logging-pattern.test.ts)                   |
| Handle a failure                  | [Error handling](./error-handling.md) | [`error-handling-pattern.test.tsx`](../../src/test/error-handling-pattern.test.tsx)   |
| Add translated copy               | [i18n](./i18n.md)                     | [`i18n-pattern.test.tsx`](../../src/test/i18n-pattern.test.tsx)                       |
| Use generated OpenAPI types       | [OpenAPI](./openapi.md)               | [`openapi-pattern.test.ts`](../../src/test/openapi-pattern.test.ts)                   |
| Add a route or read a route param | [Routing](./routing.md)               | [`routing-pattern.test.tsx`](../../src/test/routing-pattern.test.tsx)                 |
| Read configuration                | [Configuration](./configuration.md)   | [`app-config.ts`](../../src/app/config/app-config.ts)                                 |
| Persist something locally         | [Storage](./storage.md)               | [`storage.test.ts`](../../src/core/storage/storage.test.ts)                           |

## What each page covers

Every page answers the same six questions, in the same order, so you can skim:

1. **What problem does this solve?**
2. **Where does this code belong?** (which layer, per
   [frontend architecture](../02-architecture/frontend-architecture.md))
3. **Canonical example** — a short excerpt; the link above has the runnable original.
4. **What NOT to do** — the mistake this boundary exists to prevent.
5. **Why this boundary exists** — the architectural reasoning, with an ADR link where one exists.
6. **What happens if we replace the underlying technology?** — the replacement cost, from
   [dependency rules' replaceability test](../02-architecture/dependency-rules.md#the-replaceability-test).

## Before you copy an example

1. Confirm you actually need this concern for a real feature — see
   [specification workflow](../06-sdd/specification-workflow.md). These pages describe _how_, not
   _whether_ — that answer still comes from an approved specification.
2. Read [dependency rules](../02-architecture/dependency-rules.md) for the layer you're writing in.
   A pattern shown in `presentation/` is not automatically legal in `application/`.
3. Copy the _shape_, not the literal "probe" names. A real feature names things after the product
   domain, once one exists.
