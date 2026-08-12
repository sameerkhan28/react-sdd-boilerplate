# How do I call the backend?

Canonical example: [`src/test/http-pattern.test.ts`](../../src/test/http-pattern.test.ts). Contract:
[`src/core/api/index.ts`](../../src/core/api/index.ts). Adapter:
[`src/core/api/adapters/axios-http-client.ts`](../../src/core/api/adapters/axios-http-client.ts).
Background: [ADR-0017](../07-decisions/adr/0017-axios-as-approved-http-transport.md).

## What problem does this solve?

Every request to the Python backend needs the same things done consistently: a base URL, a timeout,
query/body serialisation, response decoding, and — most importantly — every possible failure
(offline, DNS, TLS, a 4xx/5xx, a malformed body) turned into the _same_ shape so the rest of the app
never has to know which one happened at the transport level.

## Where does this code belong?

- The **request itself** is issued from a feature's `infrastructure/` adapter (or, for now, from the
  pattern test standing in for one), which calls `AppServices.http.request(...)`.
- **Never call `axios` (or `fetch`) directly.** It is a lint error everywhere outside
  `src/core/api/adapters/**`.

## Canonical example

```ts
// application/ or infrastructure/ — takes the port as a parameter
async function loadThing(http: HttpClient, id: string) {
  const response = await http.request<Thing>({
    method: 'GET',
    path: `/things/${id}`,
    query: { verbose: true },
    decode: thingValidator, // a Validator from core/validation
  })
  return response.data
}
```

Full version, including a POST, headers, `AppError` classification, `retryable`, and cancellation:
[`http-pattern.test.ts`](../../src/test/http-pattern.test.ts).

## What NOT to do

- Do not `import axios` (or call `fetch`) outside `src/core/api/adapters/**` — lint fails.
- Do not inspect `error.response.status` or `axios.isAxiosError(error)` anywhere else. Branch on
  `AppError.kind` and `AppError.retryable` instead.
- Do not construct an `AxiosInstance` in a feature. `src/app` is the only place that constructs
  adapters
  ([frontend-architecture.md §4.1](../02-architecture/frontend-architecture.md#41-app--the-composition-root)).
- Do not add authentication logic (token injection, refresh) to the adapter yet — no specification
  exists ([ADR-0009](../07-decisions/adr/0009-deferred-product-dependent-decisions.md), item 5). The
  extension point is documented next to `registerCorrelationIdInterceptor` in
  `axios-http-client.ts`; add a sibling interceptor when the specification exists, and do not extend
  that function to do it.

## Why this boundary exists

`HttpRequest`/`HttpResponse` carry no transport-library type. Application code that depends on them
is unaffected by a transport change — which has already happened once in this repository (`fetch` →
Axios, ADR-0017, with zero changes to `src/core/api/index.ts` or any consumer).

## What happens if we replace the underlying technology?

One new file in `core/api/adapters/`, satisfying the same `HttpClient` interface, plus one line in
`src/app/providers` that constructs it instead. No application or feature code changes — this was
proven, not assumed, when Axios replaced `fetch`.
