# ADR-0011: Routing with React Router, confined to `app/router`

- **Status:** Accepted
- **Date:** 2026-08-11
- **Deciders:** Frontend architecture

## Context

The application needs client-side routing. Routing is unusual among our dependencies: it is
inherently a _presentation_ concern, it must be available deep in the component tree (links,
redirects, params), and every serious option has a similar component-level API.

There is no product navigation structure — it is [TBD](../../01-product/product-status.md). Whatever
we choose must therefore support an unknown route tree contributed by features that do not exist
yet.

## Decision

Use **React Router 8** in declarative (data-router) mode, with two structural rules:

1. **Route composition happens only in `app/router`.** The router is created there; nothing else
   creates routers or mutates global routing.
2. **Features contribute routes through their public API.** A feature exports a `RouteObject[]` from
   its `index.ts`; `app/router` composes them. The router never imports a feature's internals, and a
   feature never registers itself by side effect.

React Router's hooks (`useNavigate`, `useParams`, `Link`) are used **directly in feature
`presentation/` code**. No wrapper is created around them.

That last point is deliberate and is the main trade-off in this ADR: a routing wrapper would
duplicate a large API surface, hide the router's typing, and still not survive a genuine router
change. The mitigation is different — routing usage is confined to the presentation layer, so
application and domain logic never reference routes at all. Navigation _decisions_ that matter to
business logic are expressed as return values ("this operation succeeded"), and the presentation
layer decides where to go.

## Alternatives considered

| Option                                   | Why rejected                                                                                                                                                                                                                                              |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TanStack Router                          | Excellent type-safe routing, but its main advantage — typed routes generated from a route tree — pays off with a known route structure, and we have none. Heavier setup and codegen for no current benefit. Genuinely worth revisiting once routes exist. |
| React Router framework mode              | Pulls routing into build/server concerns and implies a Node server. Rejected in [ADR-0001](./0001-build-tooling-and-framework-baseline.md).                                                                                                               |
| Wouter / minimal routers                 | Smaller, but the routing needs of an unknown large app (nested layouts, lazy segments, loaders, guards) are the ones these trade away.                                                                                                                    |
| Hand-rolled routing over the History API | Re-implementing a solved, subtle problem (nested layouts, scroll restoration, blocked navigation).                                                                                                                                                        |
| A custom abstraction over the router     | Duplicates a large API for no realistic replaceability gain; hides types; adds a layer everyone must learn. Rejected per [dependency rules §2](../../02-architecture/dependency-rules.md#2-when-to-create-an-abstraction).                                |

## Consequences

**Positive**

- Features own their routes and can be added or deleted without touching each other.
- Route composition is one reviewable file.
- Nested layouts, lazy route modules, and route-level error boundaries are available when needed.
- Application/domain layers have no concept of a URL, so they are unaffected by routing changes.

**Negative / accepted costs**

- React Router's API appears directly in presentation components. A router change would touch those
  components — accepted, because the alternative wrapper costs more than it saves.
- React Router 8 requires React ≥ 19.2, coupling these two upgrade cycles.
- Route-based authorization guards are TBD
  ([ADR-0009](./0009-deferred-product-dependent-decisions.md), item 6); the composition point for
  them is `app/router`.

## Replacement cost

`app/router` (small) plus every presentation component using a router hook. Application, domain and
infrastructure layers: unaffected.

## Revisit when

- A real route tree exists and type-safe routing (TanStack Router) would materially reduce defects.
- Authentication/authorization is specified, requiring route guards.
