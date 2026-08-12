# How do I use generated OpenAPI types?

Canonical example: [`src/test/openapi-pattern.test.ts`](../../src/test/openapi-pattern.test.ts).
Fixture:
[`src/core/api/openapi/__fixture__.contract.yaml`](../../src/core/api/openapi/__fixture__.contract.yaml).
Background: [ADR-0014](../07-decisions/adr/0014-openapi-contract-with-openapi-typescript.md).

## What problem does this solve?

Hand-maintaining TypeScript types for a backend's API is a second source of truth that drifts.
`openapi-typescript` generates them from the backend's own OpenAPI document — but only the types; no
runtime client, so nothing competes with Axios.

## Where does this code belong?

```text
OpenAPI contract (backend's)
       ↓ npm run generate:api
Generated types (gitignored, src/core/api/openapi/generated/)
       ↓ consumed only here
Feature infrastructure adapter
       ↓ maps to
Application-facing type — declared by hand, never re-exported from the generated module
```

**No real backend contract exists yet.** `__fixture__.contract.yaml` is a synthetic,
clearly-labelled stand-in that proves the generation pipeline works — replace it the moment the
Python backend publishes its own document.

## Canonical example

```ts
// The generated type — used only to keep this mapper honest; never exported further.
type GeneratedProbe = components['schemas']['Probe']

// The declared, application-facing contract — the ONLY thing outside this file ever sees.
export interface ProbeResult {
  readonly id: string
  readonly note: string
}

function toProbeResult(raw: unknown): ProbeResult {
  const decoded = probeResponseValidator.validate(raw) // still decoded, like any other response
  if (!decoded.ok) throw validationError('...', decoded.issues)
  const value: GeneratedProbe = decoded.value // compile-time check that the two shapes still agree
  return { id: value.id, note: value.note }
}
```

## What NOT to do

- Do not import a generated type outside a feature's `infrastructure/` adapter. It must never appear
  in the port the adapter implements, or in `application/`/`domain/`.
- Do not derive the application-facing type via a type alias that re-exports the generated shape
  wholesale (`export type ProbeResult = GeneratedProbe`) — declare it, so the two can diverge safely
  and a compile error tells you when they disagree, same rule as Zod
  ([dependency rules §5](../02-architecture/dependency-rules.md#5-forms-and-validation)).
- Do not generate or hand-write a runtime API client from the OpenAPI document — Axios, behind
  `HttpClient`, is still the only transport.
- Do not treat the fixture contract as real, or extend it to look more "production-like." It exists
  only to prove the pipeline.

## Why this boundary exists

A generated type is exactly as replaceable as Zod's inferred types — convenient at the boundary,
dangerous as a domain model. Declaring the app-facing type by hand means a backend contract change
surfaces as a compile error in one mapper function, not a silent shape change flowing through the
whole app.

## What happens if we replace the underlying technology?

Regenerate with a different tool against the same (or a new) OpenAPI document; the mapper function
adapts. `application/`/`domain/` never imported the generated types, so they are unaffected.
