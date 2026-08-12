# How do I handle a failure?

Canonical example:
[`src/test/error-handling-pattern.test.tsx`](../../src/test/error-handling-pattern.test.tsx). Model:
[`src/core/errors/index.ts`](../../src/core/errors/index.ts). See also
[frontend-architecture.md §8](../02-architecture/frontend-architecture.md#8-error-architecture).

## What problem does this solve?

Without one error model, every component invents its own convention for "what went wrong" — checking
`error.response.status` here, `error.message.includes(...)` there. `AppError` is the one shape every
failure is converted into, so presentation code makes one kind of decision, consistently.

## Where does this code belong?

```text
Transport/infra failure (Axios, storage, …)
        ↓ toAppError() — inside the adapter
AppError                          ← the ONLY error shape that crosses this line
        ↓
Application / TanStack Query      ← propagates it; `query.error` is already an AppError
        ↓
Presentation                      ← the only layer that decides what the user sees
```

## Canonical example

```tsx
function ProbeView({ http, id }: { http: HttpClient; id: string }) {
  const { data, error, isPending, isError, refetch } = useProbe(http, id)
  if (isPending) return <p>Loading…</p>
  if (isError) {
    const appError = isAppError(error) ? error : new AppError('unknown', 'unexpected')
    return (
      <div role="alert">
        <p>Something went wrong.</p>
        <code>{appError.kind}</code>
        {appError.retryable && <button onClick={() => refetch()}>Retry</button>}
      </div>
    )
  }
  return <p>{data.note}</p>
}
```

The `isAppError(error) ? error : new AppError(...)` guard is not defensive paranoia invented for
this page — it is the same pattern already used in
[`create-query-client.ts`](../../src/app/providers/create-query-client.ts), because TanStack Query's
error type is `Error`, not statically `AppError`, even though every adapter guarantees one at
runtime.

## What NOT to do

- Do not branch on `error.response?.status`, `axios.isAxiosError(error)`, or `error.message` — none
  of those survive a transport change. Branch on `error.kind`.
- Do not invent per-component error copy or layout. Product-specific error behaviour (copy, toast vs
  inline, retry affordances) is [TBD](../01-product/product-status.md) — this page shows the
  _mechanism_, not approved copy.
- Do not let a raw vendor error (an `AxiosError`, a `ZodError`, a `DOMException`) reach
  `application/` or `presentation/` — an adapter that lets one through is a defect.
- Do not re-decide retryability in a second place. `AppError.retryable` is computed once, at the
  adapter, and reused (see how TanStack Query's retry policy reads it in `create-query-client.ts`).

## Why this boundary exists

If presentation branched on transport-specific shapes, every technology swap (HTTP client, storage
backend) would also be a presentation-layer change. `AppError.kind` is stable across all of them.

## What happens if we replace the underlying technology?

Nothing — `AppError` is our own model, not a vendor type. It has already survived one transport swap
(`fetch` → Axios, ADR-0017) with zero changes to `core/errors` or to any presentation code that
branches on `kind`.
