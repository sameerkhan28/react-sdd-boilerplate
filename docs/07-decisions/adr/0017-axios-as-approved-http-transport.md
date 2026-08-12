# ADR-0017: Axios as the approved HTTP transport (supersedes ADR-0005)

- **Status:** Accepted
- **Date:** 2026-08-11
- **Deciders:** Frontend architecture

## Context

ADR-0005 chose native `fetch` over Axios, reasoning that the platform now covers most of what Axios
historically added (timeouts via `AbortSignal`, cancellation, a consistent error shape via our own
`AppError` boundary) at zero dependency cost.

That decision is superseded by an explicit, subsequent technology-policy directive: **Axios is the
approved HTTP transport**, with native `fetch` (and other HTTP clients: `ky`, `superagent`) now the
prohibited alternative. This is a deliberate policy choice, not a discovery that `fetch` was
inadequate — the `HttpClient` contract this project built specifically to make this kind of swap
cheap (ADR-0005's own stated goal) is what made honouring the new directive a bounded, well- scoped
change rather than a rewrite.

## Decision

`HttpClient` (`src/core/api/index.ts`) is **unchanged**. The contract never named `fetch`, and it
does not name Axios either — that is the entire point of ADR-0005's original design, and it holds
regardless of which library implements it. Only the adapter changed:
`src/core/api/adapters/fetch-http-client.ts` → `axios-http-client.ts`, with one line updated in the
composition root (`src/app/providers/create-app-services.ts`).

### Where Axios lives, and where it must never appear

A single, centrally configured Axios instance is constructed inside the adapter factory
(`createAxiosHttpClient`), never by a feature and never anywhere else. This is enforced, not just
documented: `axios` is banned by `no-restricted-imports` everywhere in `src/` **except**
`src/core/api/adapters/**` — the same scoping pattern already used for `zod`
(`core/validation/adapters`) — verified by fixtures in both directions in `verify-boundaries.js`.

```text
Application / feature code
        ↓  (never imports axios directly)
HttpClient contract                    (core/api — unchanged by this ADR)
        ↓
Axios adapter                          (core/api/adapters — the only place `axios` may be imported)
        ↓
Centralized Axios instance + interceptors
        ↓
Python backend
```

### Interceptors are small, composable, and infrastructure-only

One interceptor per responsibility, registered on the single instance, rather than one large
interceptor handling every cross-cutting concern:

- **Request:** a correlation ID (`X-Request-Id`, via `crypto.randomUUID()`) — the only behaviour
  implemented today. The function is written and commented as the extension point for a future
  authentication interceptor (token injection), but **no authentication behaviour is implemented** —
  there is no approved authentication specification yet (ADR-0009, item 5). Adding one means adding
  a sibling `register*Interceptor` function, not extending this one.
- **Response / error classification:** every failure — timeout, cancellation, network, or a 4xx/5xx
  status — is converted to `AppError` before it leaves the adapter, exactly as ADR-0005 already
  required. `validateStatus` is forced to always resolve (`() => true`) so status-based
  classification happens in one place (`statusToErrorKind`) instead of being split between a
  thrown-`AxiosError` path and a resolved-response path.

Interceptors are strictly infrastructure. None of them create business entities, call a Zustand
store, trigger navigation, or run domain logic — per the explicit "interceptor design principle" in
the task that authorised this change. `navigate('/login')` inside an interceptor, or any similar
authentication/authorization side effect, is out of scope until that specification exists.

### One confirmed behavioural difference from the fetch adapter

Reading Axios's Node `http` adapter source during implementation surfaced one real, non-obvious
difference: `fetch` resolves as soon as response _headers_ arrive, with the body read separately —
this was the exact defect class ADR-0005's adapter had to guard against (a timer disposed between
headers and body). Axios's transport instead owns the _entire_ request-response lifecycle
internally, including a stalled body, so that specific defect class cannot recur in this adapter by
construction. However, Axios reports a timeout that fires **after** the response has started
streaming through a different error code (`ERR_BAD_RESPONSE`) than a timeout with no response at all
(`ECONNABORTED`), and `ERR_BAD_RESPONSE` is not exclusively a timeout code (it is also used for
stream-abort and `maxContentLength` conditions) — so it cannot be safely mapped to `kind: 'timeout'`
specifically. The adapter classifies it as `kind: 'network'` instead, which preserves the property
that actually matters (`retryable: true`) at the cost of a less specific `kind` for that one
scenario. This is verified by a real-transport test (not a fake), because a fake adapter would only
prove the fake correct, not Axios's actual behaviour.

### Testing without a mocking library

Axios's own `adapter` config option (a first-class, documented API) is used to fake responses for
fast unit tests — no `axios-mock-adapter` or similar package was added, consistent with "use the
minimum tooling necessary." Timeout, cancellation, and network-failure tests run against a real
local `http` server (Node's built-in module) instead of a fake adapter, because Axios's
timeout/cancellation handling lives inside its real transport, not in code a custom adapter function
could faithfully stand in for — confirmed by reading Axios's source rather than assumed.

One environment-specific detail, also discovered empirically rather than assumed: under Vitest's
`jsdom` test environment, `window`/`XMLHttpRequest` are defined, so Axios's own environment
detection selects its `xhr` adapter over the `http` adapter — and jsdom's XHR shim does not
correctly drive real socket timeouts. Real-transport tests force `adapter: 'http'` explicitly via
the adapter's existing `axiosInstance` injection point. **Production code is unaffected** — it never
overrides the adapter, so Axios correctly picks whatever transport fits the environment it actually
runs in.

## Alternatives considered

| Option                                                                                                          | Why rejected                                                                                                                                                                                                                                                                     |
| --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Keep native `fetch` (ADR-0005's original choice)                                                                | Superseded by explicit technology-policy direction; not revisited on technical grounds — `fetch` remains a perfectly adequate transport, and this ADR does not claim otherwise.                                                                                                  |
| Axios's own interceptor as the error-normalisation mechanism, with the adapter's `request()` doing nothing else | Rejected in favour of forcing `validateStatus: () => true` and classifying centrally — an interceptor-only design would split classification across two code paths (thrown `AxiosError` vs. a resolved non-2xx response), doubling the surface for the two paths to drift apart. |
| A generic `HttpClient`-agnostic interceptor abstraction layered over Axios's own interceptors                   | Explicitly rejected by the task that authorised this change: "avoid creating an abstraction layer over Axios merely to duplicate Axios's interceptor API." Axios's interceptor API is already the extension point.                                                               |
| Implementing token-refresh/auth handling in the response interceptor now                                        | No approved authentication specification exists (ADR-0009, item 5). Inventing behaviour ahead of that specification is exactly what `ai-development-rules.md` prohibits.                                                                                                         |
| `axios-mock-adapter` for tests                                                                                  | An additional dependency for something Axios's own `adapter` option already provides; would violate "use the minimum tooling necessary."                                                                                                                                         |

## Consequences

**Positive**

- The `HttpClient` contract's replaceability claim from ADR-0005 held under an actual swap: one new
  adapter file, one line in the composition root, zero changes to any feature, application, or
  domain code.
- Interceptor registration gives cross-cutting HTTP concerns (correlation IDs today; auth, telemetry
  later) one clear, tested extension point.
- Case-insensitive header handling is now native to the transport (`AxiosHeaders`) rather than
  hand-rolled, removing code the fetch adapter needed to write itself.

**Negative / accepted costs**

- Axios is now a runtime dependency (previously zero for HTTP). Accepted as the explicit cost of the
  technology-policy decision.
- One classification is less specific than before (`network` instead of `timeout` for a body that
  stalls after headers arrive) — documented above, and retryability is preserved.
- Tests need to know about the jsdom-vs-Node adapter-selection quirk when exercising real transport
  behaviour; production code does not.

## Replacement cost

Unchanged from ADR-0005's own claim, and now demonstrated rather than asserted: one new file in
`core/api/adapters`, one line in `app/providers`, zero changes elsewhere. The adapter's contract
tests are the acceptance suite for the next transport, exactly as ADR-0005 anticipated.

## Revisit when

- An approved authentication specification exists — implement token injection/refresh in a sibling
  request/response interceptor at that point, not before.
- A future technology-policy decision revisits HTTP transport again; the seam this ADR relies on
  (the unchanged `HttpClient` contract) is what would make that decision cheap too.
