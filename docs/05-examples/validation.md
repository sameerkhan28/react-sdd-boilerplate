# How do I validate untrusted input?

Canonical example:
[`src/test/validation-pattern.test.ts`](../../src/test/validation-pattern.test.ts). Contract:
[`src/core/validation/index.ts`](../../src/core/validation/index.ts). Adapter:
[`src/core/validation/adapters/index.ts`](../../src/core/validation/adapters/index.ts). Background:
[ADR-0006](../07-decisions/adr/0006-validation-contract-with-zod-adapter.md).

## What problem does this solve?

Two different jobs hide behind the word "validation": **parsing** untrusted input (an HTTP response,
an environment variable, a stored value) into a typed value, and **enforcing a business rule** on an
already-typed value. They need different tools and must stay independently replaceable.

## Where does this code belong?

```text
Business/application rule (pure function)   →  no library — feature domain/
        ↓
Validator contract (core/validation)        →  ours, framework-free
        ↓ implemented by
Adapter (Zod today)                          →  core/validation/adapters, replaceable
```

## Canonical example

```ts
// A business rule — plain TypeScript, no schema library
const seatsWithinCapacity: Rule<Booking> = (b) =>
  b.seats <= 4 ? null : issue('exceeds the 4-seat limit', { path: ['seats'], code: 'limit' })
const businessValidator = fromRules([seatsWithinCapacity])

// Parsing untrusted input — Zod, behind the same Validator contract
const shapeValidator: Validator<Booking> = zodValidator(z.object({ seats: z.number().int() }))

function acceptBooking(shape: Validator<Booking>, input: unknown): Booking {
  const parsed = shape.validate(input)
  if (!parsed.ok) throw validationError('Malformed booking', parsed.issues)
  const accepted = businessValidator.validate(parsed.value)
  if (!accepted.ok) throw validationError('Booking rejected', accepted.issues)
  return accepted.value
}
```

`validation-pattern.test.ts` swaps `shapeValidator` for a hand-written one and asserts
`acceptBooking` produces an identical result either way — the replacement test made concrete.

## What NOT to do

- Do not write a business rule as a Zod refinement — see [forms](./forms.md) for why.
- Do not derive a domain type via `z.infer`. Declare it by hand
  ([dependency rules §5](../02-architecture/dependency-rules.md#5-forms-and-validation)) — the same
  rule applies to a generated OpenAPI type ([OpenAPI](./openapi.md)).
- Do not throw a raw `ZodError` (or any vendor error) past the adapter boundary — convert to
  `AppError` via `validationError()`.
- Do not import `zod` outside `core/validation/adapters`, `app/config`, or feature `presentation/`
  (the React Hook Form resolver exception) — lint fails elsewhere.

## Why this boundary exists

A `Validator<T>` is just `{ validate(input): ValidationResult<T> }`. Nothing that calls it needs to
know whether the implementation is Zod, hand-written rules, or something else — which is what makes
both halves independently testable and independently replaceable.

## What happens if we replace the underlying technology?

Replacing Zod means writing one new adapter (~40 lines) satisfying the same `Validator` contract.
Every business rule, and every caller of a `Validator`, is unaffected.
