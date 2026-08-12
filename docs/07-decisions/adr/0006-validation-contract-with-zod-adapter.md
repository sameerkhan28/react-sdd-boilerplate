# ADR-0006: Validation contract with a Zod adapter

- **Status:** Accepted
- **Date:** 2026-08-11
- **Deciders:** Frontend architecture

## Context

Validation is where technology lock-in usually enters a React codebase, because it is the one
concern that legitimately spans every layer: parsing untrusted IO, enforcing business rules, and
driving form UI.

The common pattern — write a Zod schema, `z.infer` the type, use it as the domain model, wire it
into React Hook Form via a resolver — produces a codebase where the schema library _is_ the domain
model. Replacing it means rewriting business rules, and business rules become inexpressible without
a DOM and a form library.

Two genuinely different jobs are being conflated:

1. **Parsing** untrusted input (HTTP responses, environment variables, persisted data) into typed
   values. A schema library is excellent at this.
2. **Enforcing business rules** ("an order over X requires approval"). This is domain logic that
   happens to produce error messages.

## Decision

Separate them behind one small contract in `core/validation`:

```ts
interface ValidationIssue {
  path: readonly (string | number)[]
  message: string
  code?: string
}
type ValidationResult<T> =
  { ok: true; value: T } | { ok: false; issues: readonly ValidationIssue[] }
interface Validator<TValue, TInput = unknown> {
  validate(input: TInput): ValidationResult<TValue>
}
```

- **Parsing:** `core/validation/adapters` provides `zodValidator(schema)`. **Zod is importable only
  there and in `src/app/config`** (which parses environment variables). Enforced by lint.
- **Business rules:** written in feature `domain/` as pure functions returning `ValidationIssue[]`,
  with no library at all. `createValidator(fn)` lifts such a function into the contract when a
  `Validator` is required.
- **Domain types are declared, never `z.infer`red.** A schema describes an external wire format; it
  is not the domain model.
- **Forms:** the form library (not yet selected) lives in `presentation/` and is bound to
  `Validator`. It never appears in an application or domain signature.

## Alternatives considered

| Option                                        | Why rejected                                                                                                                                                                                                                      |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Use Zod directly everywhere                   | The lock-in this ADR exists to prevent. Business rules become schema refinements; the domain becomes inexpressible without Zod.                                                                                                   |
| Standard Schema (`~standard`) as the contract | Promising and worth revisiting — but it is a _library-interop_ spec whose result and issue shapes we would still need to normalise, and it does not cover hand-written business rules. Our contract is ~30 lines and owned by us. |
| Hand-write all parsing, no schema library     | Parsing untrusted IO by hand is error-prone and verbose. This is exactly where a library earns its place.                                                                                                                         |
| Valibot / ArkType instead of Zod              | Reasonable alternatives; the point of this ADR is that the choice does not matter much because it is behind an adapter. Zod picked for maturity and ecosystem familiarity.                                                        |
| No validation of backend responses            | The backend contract is unknown and will change. Unvalidated `any` from the network is how runtime crashes reach users.                                                                                                           |

## Consequences

**Positive**

- Business rules are pure functions: testable with no DOM, no form library, no schema library.
- Replacing Zod is one adapter file (~40 lines) with no domain or application changes.
- Response decoding, environment validation, and stored-value parsing all use one result shape.
- Form-library choice is deferred with no cost, because nothing depends on it.

**Negative / accepted costs**

- A small translation layer between Zod's issue format and ours, which must be kept faithful
  (covered by adapter tests).
- Contributors must resist `z.infer` for domain types — this is the rule most likely to be broken,
  so it is called out explicitly in the
  [dependency rules](../../02-architecture/dependency-rules.md#5-forms-and-validation) and in the
  [AI development rules](../../06-sdd/ai-development-rules.md#4-hard-prohibitions).

## Replacement cost

Zod → another library: one adapter file. Business rules: unchanged. Form library adoption or change:
presentation only.

## Revisit when

- Standard Schema reaches broad adoption — the adapter could then target the spec rather than a
  specific library.
- A form library is selected (a product/design decision, currently TBD).
