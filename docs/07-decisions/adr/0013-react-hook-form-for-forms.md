# ADR-0013: React Hook Form for forms

- **Status:** Accepted
- **Date:** 2026-08-11
- **Deciders:** Frontend architecture

## Context

`frontend-architecture.md` §11 always intended forms to be a presentation-layer library choice
sitting behind a stable seam, with the choice itself deferred (ADR-0009) until a form existed to
motivate it. The technology policy adopted in this pass decides it: **React Hook Form**, paired with
**Zod** (already approved for validation, ADR-0006) via `@hookform/resolvers/zod`.

The risk this ADR exists to manage is not "which form library" — it is the well-known failure mode
where a form library's schema becomes the application's validation source of truth, and business
rules end up expressed as Zod refinements reachable only from inside a form component.

## Decision

React Hook Form (and its Zod resolver) is presentation-only. It validates a form's **shape** — "is
this a positive integer" — which is a UX concern belonging entirely to the component that owns the
form. It never appears in `domain/`, `application/`, or `infrastructure/`; those layers keep the
existing, unconditional third-party ban (dependency-rules.md §3/§4).

**Business rules stay exactly where ADR-0006 put them**: plain functions in feature `domain/`,
expressed via `Rule<T>`/`fromRules`, with zero library dependency. A form's submit handler runs two
independent checks in sequence:

```text
React Hook Form + zodResolver     →  is this shape-valid? (presentation, UX)
        ↓ only if valid
Validator (fromRules)             →  does this satisfy business policy? (domain, no library)
        ↓ only if valid
Application command                →  do the thing
```

A business-rule failure is reported through the _same_ RHF `setError` mechanism a shape failure
would use — from the user's perspective there is one error experience — but the two checks remain
independently expressible and independently testable. The business rule can be, and is, tested with
zero DOM and zero form/schema library involved.

## Alternatives considered

| Option                                             | Why rejected                                                                                                                                                                                           |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Formik / Final Form                                | Not the decided technology; adopting one would fragment the form layer with no technical justification once RHF is approved.                                                                           |
| Making the Zod schema the domain model (`z.infer`) | Exactly the coupling ADR-0006 and dependency-rules.md §5 already prohibit — a schema describes external/UX shape, not business policy, and the two drift for different reasons on different timelines. |
| Hand-rolled form state                             | React Hook Form's uncontrolled-input model and validation lifecycle are a solved, well-tested problem; reimplementing it buys nothing.                                                                 |
| A custom wrapper around `useForm`                  | Would duplicate RHF's API for no replaceability gain — the same reasoning as not wrapping React Router (ADR-0011) or TanStack Query (ADR-0012).                                                        |

## Consequences

**Positive**

- Business rules remain testable with no DOM, no form library, no schema library — proven by a
  dedicated test in `src/test/react-hook-form-pattern.test.tsx` that exercises both the
  shape-validation and business-rule paths independently.
- Changing the form library later touches presentation components only.
- The `Validator` abstraction (ADR-0006) stays authoritative; RHF's resolver is one more thing that
  _produces_ a shape-valid value for it to receive, not a competing source of truth.

**Negative / accepted costs**

- Two validation passes (shape, then policy) inside one submit handler is slightly more ceremony
  than a single Zod schema with refinements. Accepted: the alternative is the coupling this ADR
  exists to prevent.
- `zod` is now importable from feature `presentation/**` (previously banned everywhere outside
  `core/validation/adapters` and `app/config`) — a new, deliberate, narrow exception; see
  dependency-rules.md §4 and the enforcement change in `eslint.config.js`.

## Replacement cost

Replacing React Hook Form touches presentation components only. Business rules, the `Validator`
contract, and the Zod-in-`core/validation/adapters` boundary are all unaffected, because none of
them ever depended on RHF.

## Revisit when

- The first real form is specified and reveals a requirement RHF cannot satisfy (per
  `ai-development-rules.md` §2: report the limitation, do not silently substitute).
