# ADR-0005: HTTP boundary over native fetch

- **Status:** Superseded by [ADR-0017](./0017-axios-as-approved-http-transport.md)
- **Date:** 2026-08-11
- **Deciders:** Frontend architecture

## Context

The application talks to a Python backend whose contract does not exist yet. Two things must be true
regardless of what that contract turns out to be:

1. No React component ever performs a raw HTTP call.
2. Replacing the HTTP library never touches business or application logic.

The most common failure is not "we chose the wrong HTTP client" — it is that the client's types
(`AxiosResponse`, `AxiosError`, interceptors) spread through the codebase until the client is
load-bearing.

## Decision

Define an application-owned contract in `core/api`:

```ts
interface HttpClient {
  request<T>(request: HttpRequest<T>): Promise<HttpResponse<T>>
}
```

`HttpRequest` is a plain declarative description — method, path, query, body, headers, timeout,
`AbortSignal`, and an optional `decode: Validator<T>` — containing **no library types**.

Implement it with **native `fetch`** in `core/api/adapters`. No HTTP library is installed.

The adapter is responsible for: base-URL joining, query serialisation, JSON encode/decode, timeout
via `AbortSignal.timeout` composed with the caller's signal, response decoding through the
`Validator` contract, and converting **every** failure into `AppError`
([ADR-0006](./0006-validation-contract-with-zod-adapter.md), `core/errors`).

Lint bans the `fetch` global outside `src/core/api/adapters/**`.

## Alternatives considered

| Option                                           | Why rejected                                                                                                                                                                                                                                                       |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Axios                                            | Adds a dependency for things the platform now does natively (interceptors are replaceable by composition; timeouts by `AbortSignal.timeout`). Its main historical advantage — a consistent error object — is exactly what our `AppError` boundary provides anyway. |
| `ky` / `wretch`                                  | Pleasant wrappers, but we still need our own contract on top to keep their types out of application code. That makes them a redundant layer.                                                                                                                       |
| A query library (TanStack Query) as the boundary | Solves caching, not transport, and would put a specific library's types in the application layer. Deferred — see [ADR-0008](./0008-state-management-deferred.md).                                                                                                  |
| Raw `fetch` calls with no contract               | The coupling this ADR exists to prevent.                                                                                                                                                                                                                           |
| Generated client from an OpenAPI spec            | Attractive once the backend contract exists; nothing to generate from today. Would sit _behind_ this boundary, not replace it.                                                                                                                                     |

## Consequences

**Positive**

- Zero runtime dependencies for HTTP; the platform does the work.
- Cancellation and timeouts are first-class from day one.
- Every backend failure arrives at application code in one shape, with a stable `kind`.
- Response decoding is available without binding anything to a schema library.
- Testing needs no HTTP mocking library — the port is trivially fakeable.

**Negative / accepted costs**

- We write and maintain ~150 lines of adapter (query serialisation, timeout composition, error
  mapping) that a library would supply.
- `fetch` error messages are terse; the adapter must add context deliberately.
- Retries, deduplication and caching are **not** provided. They will be added at the right layer
  when a requirement exists, not speculatively.

## Replacement cost

One new file in `core/api/adapters` plus one line in `app/providers`. No feature, application, or
domain code changes. The existing adapter contract tests become the acceptance suite for the
replacement.

## Revisit when

- The backend contract exists and OpenAPI-based client generation becomes attractive.
- Requirements appear for request retry/backoff, upload progress, or streaming responses — the first
  two fit inside this adapter; streaming may require extending the contract.
