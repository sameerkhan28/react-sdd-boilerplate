# How do I fetch or mutate server data?

Canonical example:
[`src/test/tanstack-query-pattern.test.tsx`](../../src/test/tanstack-query-pattern.test.tsx).
Composition root wiring:
[`src/app/providers/create-query-client.ts`](../../src/app/providers/create-query-client.ts).
Background: [ADR-0012](../07-decisions/adr/0012-tanstack-query-for-server-state.md).

## What problem does this solve?

Server data needs caching, deduplication, retry, and invalidation. Writing that by hand per feature
would be inconsistent and slow; TanStack Query does it once, consistently, everywhere.

## Where does this code belong?

The `useQuery`/`useMutation` call lives in a feature's `presentation/` hook. It calls a plain
`application/` function as its `queryFn`/`mutationFn` — that function takes ports as parameters and
has never heard of TanStack Query.

```text
React component
       ↓
Presentation query hook     ← @tanstack/react-query lives here, and only here
       ↓
Application function        ← framework-free; takes HttpClient as a parameter
       ↓
HttpClient contract → adapter
```

## Canonical example

```tsx
// application/ — no import of @tanstack/react-query
async function loadThing(http: HttpClient, id: string) {
  return (await http.request<Thing>({ method: 'GET', path: `/things/${id}` })).data
}

// presentation/ — the only place useQuery is called
function useThing(http: HttpClient, id: string) {
  return useQuery({ queryKey: ['thing', id], queryFn: () => loadThing(http, id) })
}
```

`query.error` is already an `AppError` — the HTTP adapter normalised it before TanStack Query ever
saw it, so no second error-normalisation layer is needed. Retry reuses `error.retryable`
(`create-query-client.ts`) rather than re-deciding retryability in a second place.

## What NOT to do

- Do not import `@tanstack/react-query` in `core/`, or in feature `domain/`/`application/`/
  `infrastructure/` — it is banned there by lint.
- Do not re-normalise `query.error` — it is already an `AppError`; branch on `.kind` directly (see
  [error handling](./error-handling.md)).
- Do not hand-roll a query-key convention per feature. A feature's `application/` layer owns a
  plain, framework-free key factory; presentation references it.

## Why this boundary exists

If `useQuery` appeared in `application/`, business logic would depend on a UI-layer caching library.
Keeping the query call in `presentation/` and the actual fetch in `application/` means the fetch
logic is testable with a plain fake `HttpClient` and no React at all (see
[`http-pattern.test.ts`](../../src/test/http-pattern.test.ts)).

## What happens if we replace the underlying technology?

`presentation/` hooks and the `create-query-client.ts` factory change. `application/` functions
never imported TanStack Query, so they are unaffected.
