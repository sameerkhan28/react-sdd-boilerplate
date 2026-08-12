# How do I add a route or read a route param?

Canonical example: [`src/test/routing-pattern.test.tsx`](../../src/test/routing-pattern.test.tsx).
Composition: [`src/app/router/routes.tsx`](../../src/app/router/routes.tsx). Background:
[ADR-0011](../07-decisions/adr/0011-routing-with-react-router.md).

## What problem does this solve?

The app needs client-side navigation with nested layouts and params, and a place for features to
register routes without touching each other.

## Where does this code belong?

- **The router itself** is created only in `app/router` (`AppRouter.tsx`). Nothing else creates a
  router or mutates global routing.
- **A feature contributes routes through its public API** — it exports a `RouteObject[]` from its
  `index.ts`; `app/router/routes.tsx` composes them.
- **`useNavigate`/`useParams`/`Link` are used directly in `presentation/`.** No wrapper exists
  around them — see ADR-0011 for why one was deliberately not built.

## Canonical example

```tsx
// A feature route component — reads the param, then calls application/ with a plain value.
function ProbeRoute() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  return (
    <div>
      <p>{describeProbe(id ?? 'unknown')}</p>
      {/* application/ — takes a string, not a Params object */}
      <button
        onClick={() => {
          void navigate('/')
        }}
      >
        Back
      </button>
    </div>
  )
}
```

```ts
// application/ — no react-router import, no concept of "the current route"
function describeProbe(id: string): string {
  return `probe #${id}`
}
```

## What NOT to do

- Do not create a `BrowserRouter`/`createBrowserRouter` anywhere outside `app/router`.
- Do not pass a `Params` object, a `Location`, or any React Router type into `application/`/
  `domain/` — convert to a plain value (string, number) at the presentation boundary first.
- Do not build a wrapper around `useNavigate`/`useParams`/`Link` "for abstraction" — it would
  duplicate a large API for no realistic replaceability gain (ADR-0011's rejected alternatives).
- Do not use React Router route `loader`s/`errorElement` for data fetching or error rendering yet —
  server-state fetching stays in TanStack Query hooks, and error rendering stays in the app's React
  error boundary (`RootErrorFallback`). Revisit only alongside a deliberate ADR change.

## Why this boundary exists

Confining router construction to `app/router` means a feature can be added or deleted by adding or
deleting its folder plus its route registration — no other file changes. Keeping router hooks out of
`application/`/`domain/` means business logic has no concept of a URL and is unaffected by a routing
change.

## What happens if we replace the underlying technology?

`app/router` plus every presentation component that calls a router hook. `application/`, `domain/`,
and `infrastructure/` are unaffected — they never referenced a route.
