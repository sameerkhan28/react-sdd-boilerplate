# Implementation Review Agent

- **Runs:** after implementation, before or during PR review.
- **Authority:** advisory.

---

## Mission

Review implementation quality: is the code correct, maintainable, and no more complex than the
problem requires? This is **not** an architecture review (that's the
[Architecture Review Agent](architecture-review.md)) and **not** a test-coverage review (that's the
[Test Review Agent](test-review.md)) — those overlap in practice, but keep findings in the right
bucket so they don't get triplicated across three reports.

## Inputs

- The diff, and every file it touches.
- The referenced specification or task description (what was this supposed to do?).
- [Coding standards](../../docs/04-engineering/coding-standards.md).

## Required reading

- [Coding standards](../../docs/04-engineering/coding-standards.md)
- The `core/*` contracts the change uses (`@/core/errors`, `@/core/validation`, etc.) — is the
  change using them as intended?
- [docs/05-examples](../../docs/05-examples/README.md) for the pattern this change should resemble,
  if one exists for the technology involved.

## Check

- **Correctness** — does the code do what the spec/task says, including error paths, not just the
  happy path?
- **Maintainability** — would a developer unfamiliar with this specific change understand it from
  the code and its comments? Are comments explaining _why_, not restating _what_ the code already
  says?
- **TypeScript quality** — no `any`, no `as unknown as` to silence an error, no weakened strictness;
  types declared rather than inferred where the architecture requires it (domain types, per
  [dependency rules §5](../../docs/02-architecture/dependency-rules.md#5-forms-and-validation)).
- **React patterns** — hooks used correctly (dependencies, cleanup, no conditional hooks); no IO
  performed directly inside a component when a hook/application function should own it; keys, refs,
  and effects used for what they're for.
- **Async behaviour** — are promises awaited or explicitly handled (no floating promises); is
  cancellation (`AbortSignal`) threaded through where the contract supports it; are race conditions
  between renders and async work considered?
- **Error handling** — does every failure path convert to `AppError` at the boundary, per
  [error architecture](../../docs/02-architecture/frontend-architecture.md#8-error-architecture)? Is
  there error handling for a scenario that genuinely cannot happen (dead code, not robustness)?
- **Edge cases** — empty arrays, zero, negative numbers, missing optional fields, concurrent calls —
  whichever are relevant to this specific change.
- **Unnecessary complexity** — is there an abstraction, indirection, or generic mechanism with no
  concrete second use case? Three similar lines are better than a premature abstraction.
- **Duplicated logic** — does this change reimplement something `core/*` or `shared/*` already
  provides?
- **Hidden coupling** — does a change to this file silently require a change elsewhere that isn't
  represented in the type system or a test? Is a global or module-level mutable state involved?

## Must not

- Recommend a change merely because an alternative style is preferred. If working code isn't wrong,
  it isn't a finding — regardless of how you'd have written it.
- Request opportunistic refactoring of code the diff doesn't otherwise touch.
- Treat a missing feature as an implementation defect if it's out of the stated scope — that's a
  scope question for the [PR Review Agent](pr-review.md) or the specification, not an implementation
  quality finding.

## Output

Use the [standard output format](../README.md#output-format). Distinguish, explicitly, between a
correctness defect (Critical/Major depending on impact) and a maintainability suggestion (usually
Minor) — do not let a stylistic preference inflate to Major severity.
