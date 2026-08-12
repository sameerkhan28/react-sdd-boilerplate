# Frontend Architecture

- **Status:** Authoritative. Implementation must conform to this document.
- **Last reviewed:** 2026-08-11
- **Scope:** React frontend only. The Python backend lives in another repository.

---

## 1. Goal

Build a frontend that can absorb a large, currently unknown product without rewrites, and that can
survive the replacement of any individual third-party technology.

The design objective is **controlled replaceability**, not abstraction for its own sake. Every
boundary in this document exists because something concrete is expected to change behind it.

## 2. The one rule that matters

> Business and application logic must not become coupled to replaceable infrastructure, UI, or
> third-party libraries.

```text
Business / application logic
        ↓  depends on
Application-facing contract        (owned by us, stable, framework-free)
        ↑  implemented by
Adapter                            (owned by us, thin, disposable)
        ↓  uses
Third-party technology             (replaceable)
```

Dependencies point **inward and downward toward contracts**, never outward toward vendors.

## 3. Layers

```text
┌──────────────────────────────────────────────────────────┐
│ Presentation      React components, routing, UI state     │
├──────────────────────────────────────────────────────────┤
│ Application       use cases, orchestration, ports         │
├──────────────────────────────────────────────────────────┤
│ Domain            pure business rules and types           │
├──────────────────────────────────────────────────────────┤
│ Infrastructure    adapters over HTTP, storage, logging…   │
└──────────────────────────────────────────────────────────┘
```

Runtime dependency direction:

```text
Presentation → Application → Domain
                    ↑
            Infrastructure    (implements ports declared by Application/Core)
```

Infrastructure is **plugged in at the composition root**, never imported by Domain or by Application
logic.

| Layer              | Responsibility                                                             | May import                                                                           | Must never import                                                                                   |
| ------------------ | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| **Domain**         | Business rules, invariants, value types. Pure, synchronous, deterministic. | Its own layer only                                                                   | React, HTTP clients, storage, UI libraries, browser APIs, validation libraries, any `core/` adapter |
| **Application**    | Use cases; orchestrates domain + ports; owns application state shape.      | Own domain, own application, `core/*` contracts, `shared/types`, `shared/utils`      | React, DOM, concrete adapters, other features' internals                                            |
| **Presentation**   | Rendering, user interaction, view state, accessibility.                    | Own application, own domain, `shared/*`, `core/*` contracts (types only in practice) | HTTP clients, storage APIs, another feature's internals, `core/*/adapters`                          |
| **Infrastructure** | Implements ports using concrete technology.                                | `core/*`, own domain/application types                                               | Presentation, other features                                                                        |

`Application` is allowed to import `core/*` contracts because those contracts are ours and are
framework-free. It is **not** allowed to import `core/*/adapters` — that is the composition root's
job.

## 4. Source structure

```text
src/
├── main.tsx                    Entry point. Mounts the app. Nothing else.
│
├── app/                        Composition root. The only place that wires concretes.
│   ├── config/                 Typed, validated application configuration
│   ├── providers/              Service container construction + React providers
│   ├── router/                 Route composition (features contribute routes)
│   └── App.tsx                 Application shell
│
├── core/                       App-wide technical capability boundaries
│   ├── api/                    HTTP contract (+ adapters/)
│   ├── configuration/          The only module allowed to read the environment
│   ├── errors/                 The single application error model
│   ├── logging/                Logger contract (+ adapters/)
│   ├── services/               AppServices port aggregate (framework-free)
│   ├── storage/                Key/value persistence contract (+ adapters/)
│   └── validation/             Validation contract (+ adapters/)
│
├── shared/                     Cross-feature, product-neutral building blocks
│   ├── components/             Generic presentational components
│   ├── constants/
│   ├── hooks/
│   ├── services/               React binding for the AppServices container
│   ├── types/
│   └── utils/
│
└── features/                   One folder per product capability (none yet — see §6)
```

### 4.1 `app/` — the composition root

`app/` is the **only** place allowed to import `core/*/adapters`. It reads configuration, constructs
adapters, assembles the `AppServices` container, and provides it to the React tree.

Consequence: swapping an adapter (fetch → something else, console logger → a hosted provider) is a
change in `app/providers/` plus a new adapter file. No feature code changes.

### 4.2 `core/` — technical capabilities

Each `core/` module has the same shape:

```text
core/<capability>/
├── index.ts          Public contract: types + interfaces. Framework-free.
└── adapters/         Concrete implementations. Importable only from src/app/**.
    └── index.ts
```

`core/` is **product-neutral infrastructure**. It must never import from `features/` and must never
contain business rules.

### 4.3 `shared/` — reusable, product-neutral code

Governed by [§17 of the dependency rules](./dependency-rules.md#7-shared-code-rules). `shared/` is
not a junk drawer: code earns its place there by being genuinely reusable, stable, and owned by no
single feature.

### 4.4 `features/` — product capabilities

See §6. Currently empty by design: no approved product requirements exist
([product status](../01-product/product-status.md)).

## 5. Composition root and dependency inversion

```text
environment variables
        ↓
core/configuration        (single point of environment access)
        ↓
app/config                (typed + validated AppConfig, fails fast)
        ↓
app/providers             (constructs adapters → AppServices)
        ↓
shared/services           (React context binding: <ServicesProvider>, useServices())
        ↓
features                  (consume ports; never construct adapters)
```

`AppServices` (declared in `core/services`) is a plain typed object:

```ts
interface AppServices {
  readonly config: AppConfig
  readonly http: HttpClient
  readonly logger: Logger
  readonly storage: KeyValueStorage
}
```

This is dependency injection without a DI framework — deliberate, per
[§25 of the task brief](../06-sdd/specification-workflow.md#5-anti-patterns) and
[ADR-0007](../07-decisions/adr/0007-dependency-injection-without-a-framework.md).

**Why the port aggregate and the React binding are separate modules:** `core/services` stays
framework-free so application-layer code can depend on the `AppServices` type without pulling in
React; `shared/services` owns the React context so `app/` and `features/` can both use it without
creating an `app ⇄ feature` cycle.

## 6. Feature architecture

Features are organized by **product capability**, not by technical file type.

```text
features/<capability>/
├── domain/           Pure business rules and types. No React. No IO.
├── application/      Use cases, ports, orchestration. No React. No DOM.
├── infrastructure/   Adapters that satisfy this feature's ports
├── presentation/     Components, hooks, routes
└── index.ts          The feature's public API — the ONLY entry point
```

Rules:

1. **A feature's `index.ts` is its contract.** Everything else is private.
2. **Features must not import another feature's internal files.** `features/a` may import
   `features/b` only through `features/b`'s public API, and only when a real dependency exists.
   Prefer no coupling at all.
3. **A feature owns its stack top-to-bottom.** It should be deletable by deleting its folder plus
   its route registration.
4. **Not every feature needs all four segments.** A presentation-only capability has a
   `presentation/` folder and nothing else. Do not create empty segments to look symmetrical.
5. **Feature-owned code stays feature-owned** until reuse is _proven_, not anticipated.

These rules are enforced automatically by `eslint-plugin-boundaries` — see
[dependency rules](./dependency-rules.md).

### 6.1 Route registration

A feature exports its routes from its public API; `app/router` composes them. The router never
reaches into a feature's internals, and a feature never mutates global routing.

```ts
// features/<capability>/index.ts
export { capabilityRoutes } from './presentation/routes'
```

```ts
// app/router/routes.tsx
import { capabilityRoutes } from '@/features/<capability>'
```

## 7. API architecture

```text
Python backend's OpenAPI document                       ← does not exist yet
        ↓ npm run generate:api (openapi-typescript, ADR-0014)
Generated types                                          ← gitignored, types only, no runtime client
        ↓ consumed only inside the adapter below
Feature application logic
        ↓ depends on
Feature port  (e.g. interface ThingRepository)          ← owned by the feature
        ↑ implemented by
Feature infrastructure adapter                          ← owned by the feature; declares its own
                                                            app-facing type, never re-exports the
                                                            generated one
        ↓ uses
core/api HttpClient contract                            ← owned by the platform
        ↑ implemented by
core/api/adapters (Axios, ADR-0017)                     ← replaceable
        ↓
HTTP transport → Python backend
```

Rules:

- **No raw `fetch`/`axios` calls in components.** Enforced by lint: `fetch` and `axios` are banned
  outside `src/core/api/adapters/**`.
- **Requests are declarative.** `HttpRequest` describes method, path, query, body, headers, timeout
  and cancellation — no transport-library types leak through.
- **Responses are decoded at the boundary.** `HttpRequest.decode` accepts a `Validator` from
  `core/validation`, so response validation does not bind anything to a specific validation library.
- **Transport failures never escape as vendor errors.** The adapter converts every failure into the
  `AppError` model.
- **Generated OpenAPI types stay behind the adapter.** A generated type may appear inside a
  feature's `infrastructure/` adapter; it never appears in the port the adapter implements, and
  never in `application/`/`domain/`. Declare the application-facing type by hand — the same "don't
  derive the domain model from a schema" rule that applies to Zod (dependency-rules.md §5) applies
  identically to a generated OpenAPI type.
- **No real endpoints exist yet.** Backend paths, payloads and error codes are
  [TBD](../01-product/product-status.md). `src/core/api/openapi/__fixture__.contract.yaml` is an
  isolated, clearly-labelled fixture that proves the generation pipeline works — it is not, and must
  never be treated as, the real contract.

## 8. Error architecture

```text
Transport / runtime failure
        ↓
Adapter (core/api/adapters, core/storage/adapters, …)
        ↓ toAppError()
AppError                      single application error model
        ↓
Application / feature logic   decides recoverable vs fatal
        ↓
Presentation                  decides what the user sees (product-specific → TBD)
```

`AppError` carries a stable `kind` (`network`, `timeout`, `canceled`, `unauthorized`, `forbidden`,
`not_found`, `conflict`, `rate_limited`, `server`, `storage`, `validation`, `unknown`), an optional
`code`, an optional HTTP `status`, structured `issues` for validation failures, a `retryable` hint,
and the original `cause`.

Application code branches on `kind` — never on `error.response.status`, never on
`axios.isAxiosError`, never on a vendor error shape.

**Product-specific error behavior is TBD:** user-facing copy, toast vs inline vs page, retry
affordances, error reporting destination.

## 9. Configuration architecture

```text
.env files / CI environment
        ↓
core/configuration        readEnvironment() — the only import.meta.env access in the codebase
        ↓
app/config                validates + freezes → AppConfig
        ↓
AppServices.config        injected everywhere else
```

- Environment access outside `src/core/configuration/**` is a lint error.
- Configuration is validated at startup through the `Validator` contract. Invalid configuration
  fails fast with a message naming the offending variables.
- Only `VITE_`-prefixed variables reach the browser bundle. **Secrets must never be placed in
  frontend environment variables** — anything in the bundle is public.

## 10. State architecture

| Kind of state            | Where it lives                                                                   | Decision                                                                          |
| ------------------------ | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Component/view state     | `useState`/`useReducer` in `presentation/`                                       | Settled                                                                           |
| Server state / caching   | TanStack Query, in a `presentation/` hook over an `application/` function        | Settled — [ADR-0012](../07-decisions/adr/0012-tanstack-query-for-server-state.md) |
| Client/application state | Zustand: vanilla store in `application/state/`, React binding in `presentation/` | Settled — [ADR-0015](../07-decisions/adr/0015-zustand-for-client-state.md)        |
| Global app state         | None today                                                                       | **Deferred** — no requirement exists                                              |

Presentation calls `useSomething()`; whether that hook is backed by `useState`, a TanStack Query
`useQuery`, or a Zustand-bound `useStore` is the calling component's business only, not application
logic's.

**Query-key convention:** a feature's `application/` layer owns a plain, framework-free key factory
(tuples only — `{ all: ['thing'], detail: (id) => ['thing', 'detail', id] }`); the presentation hook
that calls `useQuery` references it. This keeps "what identifies this data" out of presentation
without pulling TanStack Query into `application/`.

**Why TanStack Query needs no error-normalisation layer of its own:** the HTTP adapter
(ADR-0005/ADR-0017) already converts every failure to `AppError` before it reaches the query cache —
`query.error` is already an `AppError`, branched on `.kind` exactly like any other failure. Retry
policy reuses `error.retryable` rather than re-deciding retryability in a second place
(`src/app/providers/create-query-client.ts`).

**Why Zustand is split, not used via its default `create()` everywhere:** `zustand`'s default entry
point returns a React hook — importing it in `application/` would make business logic
framework-dependent by stealth, exactly the coupling this document exists to prevent. See
[ADR-0015](../07-decisions/adr/0015-zustand-for-client-state.md) for the full reasoning and the one
narrow, lint-enforced exception (`zustand/vanilla`, allowed in `application/`;
`zustand`/`zustand/react` are not).

## 11. Forms and validation

See [dependency rules §5](./dependency-rules.md#5-forms-and-validation). Summary:

```text
Domain rule (pure function)         →  no library
        ↓
core/validation Validator contract  →  ours
        ↓
Adapter (Zod)                       →  replaceable, used only at IO edges
        ↓
Form library binding (React Hook Form, ADR-0013)  →  presentation-only
```

`zod` is importable from feature `presentation/**` specifically for the React Hook Form Zod
resolver, and nowhere else outside `core/validation/adapters`/`app/config` (dependency-rules.md §4).
The resolver validates _shape_; it never becomes the domain model, and a business-rule violation is
never expressed as a Zod refinement — proven independently in
`src/test/react-hook-form-pattern.test.tsx`.

Business rules are pure functions returning `ValidationIssue[]`. They are testable without a DOM, a
form library or a schema library.

## 12. Testing architecture

See [testing strategy](../04-engineering/testing-strategy.md). The architectural requirement:
**business and application logic must be testable without rendering the application**. Because
domain and application layers are framework-free and receive ports by injection, they are tested as
plain functions with fake ports.

## 13. What this architecture deliberately does not have

Server state, client state, forms, validation, API-contract generation, HTTP transport, and i18n are
**decided** (ADRs 0006, 0012–0017) — they moved out of this list in this revision. Still absent by
design until a requirement justifies it — see
[ADR-0009](../07-decisions/adr/0009-deferred-product-dependent-decisions.md):

- No UI component library or design system
- No auth implementation
- No analytics or error-reporting provider
- No feature-flag system
- No date/time library
- No mock server (MSW) — added with the first real API contract

Each has a documented seam to enter through. None is stubbed out with an empty wrapper.

## 14. Extension points summary

| Need                          | Enter through                                                                                      | Touches business logic? |
| ----------------------------- | -------------------------------------------------------------------------------------------------- | ----------------------- |
| New product capability        | `src/features/<capability>/` + route registration                                                  | n/a                     |
| New backend call              | Feature port + feature infrastructure adapter over `HttpClient`                                    | No                      |
| New server-state query        | `useQuery`/`useMutation` in `presentation/`, calling an `application/` function                    | No                      |
| New client/application state  | `zustand/vanilla` store in `application/state/` + `zustand/react` binding in `presentation/`       | No                      |
| New form                      | React Hook Form + `zodResolver` in `presentation/`; business rules stay in `domain/`               | No                      |
| New translated copy           | Translation key in `i18n-resources.ts` + `useTranslation()`/`t()` in `presentation/`               | No                      |
| Real backend OpenAPI contract | Replace the fixture at `src/core/api/openapi/`; wire a feature adapter to the real generated types | No — via the adapter    |
| Replace HTTP transport        | New `core/api/adapters/*` + one line in `app/providers`                                            | No                      |
| Replace validation library    | New `core/validation/adapters/*`                                                                   | No                      |
| Replace logging provider      | New `core/logging/adapters/*`                                                                      | No                      |
| Replace storage backend       | New `core/storage/adapters/*`                                                                      | No                      |
| Add UI library                | `shared/components` + `app/providers` (theme)                                                      | No                      |
| Add auth                      | New `core/` capability + provider; feature ports unchanged                                         | Depends — TBD           |

## 15. Related documents

- [Dependency rules](./dependency-rules.md)
- [Coding standards](../04-engineering/coding-standards.md)
- [Testing strategy](../04-engineering/testing-strategy.md)
- [ADR index](../07-decisions/adr/README.md)
