# ADR-0014: OpenAPI contract, generated with `openapi-typescript`

- **Status:** Accepted
- **Date:** 2026-08-11
- **Deciders:** Frontend architecture

## Context

The Python backend's contract does not exist yet (product-status.md). The technology policy decides,
ahead of that contract existing, that **OpenAPI is the authoritative API-contract mechanism** and
that the frontend generates TypeScript artifacts from it rather than hand-writing or inventing types
for endpoints nobody has specified.

Two structural risks needed a decision now, before any real contract exists to make them concrete:

1. **Which generator.** Several tools turn an OpenAPI document into TypeScript, and they solve
   meaningfully different problems — some generate _types only_, others generate a full runtime
   client.
2. **Where the generated code is allowed to reach.** Generated artifacts must not spread through the
   application, or replacing the generator (or the transport) becomes a rewrite.

## Decision

**`openapi-typescript`** (devDependency), generating **types only, no runtime client**, via a
documented command: `npm run generate:api`.

This was the deciding factor: it produces plain TypeScript type declarations with zero runtime
footprint and no bundled HTTP client, so it cannot compete with — or need reconciling against — the
Axios-based `HttpClient` adapter (ADR-0017). A generator that _also_ produces a client (e.g. Orval,
`openapi-generator-cli`) would hand us a second HTTP layer to keep consistent with the first, for no
benefit, and would violate "use the minimum tooling necessary" by installing far more than the
boundary needs.

```text
Python backend's OpenAPI document
        ↓  npm run generate:api  (openapi-typescript)
Generated TypeScript types                    (gitignored, reproducible, never hand-edited)
        ↓  consumed only inside a feature's infrastructure adapter
Application-facing contract                   (declared by hand — dependency-rules.md §5)
        ↓
Application / domain
```

Generated types are consumed **only** at the point a feature's infrastructure adapter decodes a
response. The application-facing type is _declared_, never re-exported or type-aliased from the
generated module — the same "declare, don't derive from a schema" rule ADR-0006 established for Zod
applies identically here: an OpenAPI schema describes the wire format, not the domain model. Nothing
outside that one adapter file ever imports a generated type.

`openapi-typescript` produces **compile-time types only** — no runtime validation. A generated type
asserts a shape to the compiler; it proves nothing about what actually arrives over the wire.
Runtime decoding of an untrusted response still goes through the existing `Validator` contract
(ADR-0006), typically a hand-written Zod schema kept in sync with the OpenAPI schema by the
developer wiring up that endpoint. This is a known seam, not a gap: generating a _runtime validator_
from the same OpenAPI document would be a second generator, which "do not introduce multiple
competing generators" rules out for now. Revisit if keeping the two in sync by hand becomes a real
maintenance cost.

### Generated code rules

- Lives at `src/core/api/openapi/generated/`, **gitignored** — reproducible from the committed
  contract, so there is nothing to go stale in version control.
- Carries `openapi-typescript`'s own "auto-generated, do not edit" header.
- Regenerated automatically before anything that needs it can run stale (`pretypecheck`, `pretest`,
  `prelint` all invoke `npm run verify:openapi`), and independently verifiable via
  `npm run verify:openapi`, which is also its own step in `npm run validate` and CI.
- Excluded from ESLint and Knip (`eslint.config.js`, `knip.json`) — it is not our code, and our
  style/architecture rules do not apply to code we do not own.

### The fixture contract

Because no real backend contract exists, `src/core/api/openapi/__fixture__.contract.yaml` is a
small, clearly-labelled, synthetic OpenAPI document ("Probe", not a real product concept), committed
so that the generation pipeline is provable and testable now. `scripts/verify-openapi.js`
regenerates from it and asserts the output contains the expected structure.
`src/test/openapi-pattern.test.ts` demonstrates the generated-type → adapter → declared-contract
mapping end to end. Both are deleted, and replaced with the real contract and real adapter code, the
moment the backend's actual OpenAPI document exists.

## Alternatives considered

| Option                                                           | Why rejected                                                                                                                                                                                                     |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Orval                                                            | Generates a full client (optionally with TanStack Query hooks baked in), which would compete with the Axios-based `HttpClient` this foundation already owns — two HTTP layers to keep consistent for no benefit. |
| `openapi-generator-cli`                                          | Java-based, heavyweight, generates full multi-language clients; far more than a types-only need justifies, and a JVM dependency for a TypeScript-only project is disproportionate.                               |
| `swagger-typescript-api`                                         | Also client-generating, same objection as Orval; less widely adopted than `openapi-typescript` for the types-only use case.                                                                                      |
| Hand-maintained API types                                        | Exactly what generation exists to avoid — types drift from the real contract silently, discovered only at runtime.                                                                                               |
| Generating a runtime validator too (e.g. from the same document) | A second generator, prohibited by "use the minimum tooling necessary" and "do not introduce multiple competing generators." Accepted as a documented gap instead.                                                |

## Consequences

**Positive**

- Zero runtime dependency footprint from the generator — it only ever produces compile-time types.
- No competition with the Axios transport decision; the two boundaries (ADR-0014, ADR-0017) compose
  cleanly.
- The pipeline is provable today, against a fixture, without inventing a real contract.
- Generated code cannot go stale in the repository because it is never committed.

**Negative / accepted costs**

- Runtime validation of a generated shape still requires a hand-written `Validator` (typically a Zod
  schema) kept in sync manually — an explicit, documented gap, not an oversight.
- The fixture contract and its test must be deleted deliberately once the real contract lands;
  nothing forces that cleanup automatically.

## Replacement cost

Replacing the generator: one new command in `package.json`, one new script if the CLI invocation
shape changes, no changes to any feature's adapter code beyond re-running generation (the declared
application-facing types are what adapters actually consume, and those do not change just because
the generator did).

## Revisit when

- The Python backend publishes its real OpenAPI document — replace the fixture, delete
  `src/test/openapi-pattern.test.ts`, and wire real feature adapters to the real generated types.
- Keeping a hand-written Zod schema in sync with the OpenAPI schema becomes a recurring source of
  drift bugs — evaluate a schema generator at that point, as a distinct decision.
