# `src/test/`

Shared test fixtures, render helpers, and **architecture-pattern tests**. Nothing here is product
code — see [product status](../../docs/01-product/product-status.md).

## Fixtures and helpers

| File              | Purpose                                                                               |
| ----------------- | ------------------------------------------------------------------------------------- |
| `setup.ts`        | Vitest global setup (`jest-dom` matchers).                                            |
| `services.ts`     | `createTestServices` / `createStubHttpClient` — hand-written fakes for `AppServices`. |
| `query-client.ts` | `createTestQueryClient` — a fresh, retry-disabled `QueryClient` per test.             |
| `i18n.ts`         | `createTestI18n` — a fresh i18next instance per test, reusing production resources.   |
| `render.tsx`      | `renderWithProviders` — renders a component inside the real provider stack.           |

## Architecture-pattern tests

Each file below proves that one approved technology's documented boundary (CLAUDE.md § Approved
Technology Policy) actually holds, using a synthetic example — never a product entity. They are the
canonical "how do I use X here" reference; see [docs/05-examples](../../docs/05-examples/README.md)
for the prose write-up of each.

| File                               | Proves                                                                                                          |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `http-pattern.test.ts`             | Application code depends on `HttpClient`, never on Axios (ADR-0017)                                             |
| `tanstack-query-pattern.test.tsx`  | Server state lives in `presentation/` hooks over `application/` (ADR-0012)                                      |
| `zustand-pattern.test.tsx`         | Vanilla store + React binding split (ADR-0015)                                                                  |
| `react-hook-form-pattern.test.tsx` | Shape validation vs. business rules stay separate (ADR-0013)                                                    |
| `validation-pattern.test.ts`       | Parsing and business rules are independent behind one `Validator` contract (ADR-0006)                           |
| `logging-pattern.test.ts`          | The `Logger` port is injected, and what belongs in a log entry                                                  |
| `error-handling-pattern.test.tsx`  | The `AppError` lifecycle from transport to a presentation decision                                              |
| `i18n-pattern.test.tsx`            | Namespaces, interpolation, language switching, fallback (ADR-0016)                                              |
| `openapi-pattern.test.ts`          | Generated types stay behind a mapper; the app-facing type is declared (ADR-0014)                                |
| `routing-pattern.test.tsx`         | Route params/navigation are read directly in presentation; application logic has no concept of a URL (ADR-0011) |

## Adding a new one

Only add a pattern test for a concern the
[approved-technology allowlist](../../CLAUDE.md#approved-technology-policy) already covers, and only
when no existing pattern test already demonstrates it — check this table first. Name it
`<topic>-pattern.test.{ts,tsx}`, open with a doc comment stating which architecture document/ADR it
proves, and use a name (`probe`, `booking`, `counter`, …) that could not be mistaken for a product
entity.
