# Specification-Driven Development Workflow

- **Status:** Authoritative.
- **Last reviewed:** 2026-08-11

---

## 1. The rule

> **No specification → no implementation.**

Product code is written from an approved specification. If the specification is missing, incomplete,
or ambiguous, the correct output is **a question**, not code.

This exists because the expensive failures in frontend projects are not bugs — they are
correctly-implemented guesses that become load-bearing.

## 2. The pipeline

```text
Requirement            PRD/BRD, stakeholder decision, defect report
    ↓
Specification          docs/03-specifications/<area>/<name>.md
    ↓
Architecture decision  ADR, if the decision is significant
    ↓
Implementation plan    scope, touched boundaries, test plan
    ↓
Implementation         code + tests + doc updates
    ↓
Automated validation   npm run validate (Husky's pre-push runs the fast subset already)
    ↓
AI review              .ai/ agents — boundary + spec conformance pass, see .ai/README.md
    ↓
Human review           correctness, necessity, clarity — mandatory, never replaced by AI review
    ↓
Pull request           opened against master, PR template filled in
    ↓
CI                     .github/workflows/ci.yml, the same commands, from a clean checkout
    ↓
Merge
```

This is the same lifecycle as
[development workflow §5](../04-engineering/development-workflow.md#5-the-change-lifecycle) — one
diagram, referenced from both places it's needed, not two.

Each stage has an exit condition. You do not proceed past a stage whose exit condition is unmet.

| Stage                 | Exit condition                                                                                |
| --------------------- | --------------------------------------------------------------------------------------------- |
| Requirement           | A named owner has stated the need and can answer questions about it                           |
| Specification         | Behaviour, inputs, outputs, error cases and acceptance criteria are written down and approved |
| Architecture decision | Significant choices recorded as ADRs, with alternatives and consequences                      |
| Implementation plan   | Scope, affected layers/boundaries, new dependencies, and test plan agreed                     |
| Implementation        | Code conforms to the spec; tests exist; docs updated                                          |
| Automated validation  | `npm run validate` green; `npm run deadcode` clean                                            |
| AI review             | Relevant `.ai/` agents run; no Critical/Major finding unresolved                              |
| Human review          | PR checklist satisfied; human approval given (never substituted by an AI verdict)             |
| Pull request          | PR template filled in, opened against `master`                                                |
| CI                    | Both `ci.yml` jobs green                                                                      |

### Technology selection is part of the implementation plan, not a free choice

Where a requirement touches a concern the
[technology allowlist](../../CLAUDE.md#approved-technology-policy) already covers, the
implementation plan names the approved technology — it does not leave the choice open:

```text
Requirement
    ↓
Approved architectural capability   (e.g. "this needs server state")
    ↓
Approved technology                 (TanStack Query — not a choice made per-task)
    ↓
Implementation
    ↓
Verification                        (npm run verify:dependencies + verify:boundaries)
```

An implementation must not independently pick a competing library for a capability the allowlist
already decided (Redux instead of Zustand; Formik instead of React Hook Form; `fetch`/`ky` instead
of Axios) — see [AI development rules §3](./ai-development-rules.md#3-during-implementation) and
[dependency rules §6](../02-architecture/dependency-rules.md#6-third-party-dependency-policy).
Introducing a **new** dependency for a concern the allowlist does not yet cover still follows the
existing six-question justification process; the allowlist only removes the choice for concerns it
already names.

## 3. Specification format

Specifications live in `docs/03-specifications/` (created when the first one is written) and use
this template:

```markdown
# <Capability / change name>

- **Status:** draft | approved | implemented | superseded
- **Owner:** <name> **Source:** <PRD/BRD reference or decision record> **Last updated:** <date>

## Problem

What need exists, and for whom. No solution language.

## Scope

In scope / explicitly out of scope.

## Behaviour

Observable behaviour. Inputs, outputs, states, transitions.

## Business rules

Numbered, testable rules. Each becomes a domain-layer test.

## Data

Entities, fields, types, constraints. Backend contract references.

## Errors and edge cases

Every failure mode and the required behaviour for each.

## Acceptance criteria

Numbered, verifiable statements. Each maps to at least one test.

## Open questions

Anything unresolved. An approved spec has none.

## Non-goals

What this deliberately does not do.
```

Rules for specifications:

- **Behaviour, not implementation.** A spec says what is true, not which component renders it.
- **Every business rule is numbered** so tests and code comments can cite it.
- **Every error case is specified.** "Handle errors gracefully" is not a specification.
- **Open questions block approval.** A spec with open questions cannot be implemented — only the
  unblocked portion may proceed, explicitly scoped.

## 4. Current state

**No specifications exist**, because no PRD/BRD exists. See
[product status](../01-product/product-status.md).

Until requirements arrive, only work that is provably product-independent may proceed: build
tooling, type safety, transport, error modelling, configuration, logging, storage, validation
contracts, testing infrastructure, CI, documentation.

Anything that requires knowing what the product _does_ is blocked, by design.

## 5. Anti-patterns

These are the failure modes this workflow exists to prevent:

| Anti-pattern                                                       | Why it is banned                                                                                      |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| "I'll add a placeholder entity so the structure is visible"        | Placeholders become real. Fake structure is architecture nobody agreed to.                            |
| "The spec is unclear so I picked something sensible"               | An undocumented guess is indistinguishable from a requirement once merged.                            |
| "I'll build it generically so it works either way"                 | Generic-for-unknown-requirements produces the most expensive abstraction: one that fits nothing well. |
| "I added a small dependency while I was in there"                  | Dependencies are architecture. They get their own justification and review.                           |
| "I refactored the surrounding code too"                            | Unrelated changes hide the real diff and expand the blast radius.                                     |
| "Tests can come later"                                             | They do not. Behaviour without a test is behaviour nobody can safely change.                          |
| Empty interfaces, factories, and service classes "for scalability" | Complexity with no consumer. Scalability is the ability to add complexity later, not having it now.   |

## 6. Handling ambiguity

When you hit a gap:

1. **Stop.** Do not fill it.
2. **Complete everything that does not depend on the answer.**
3. **Write the question down precisely**: what is unknown, what depends on it, what the plausible
   options are, and what you recommend.
4. **Escalate** to the specification owner.
5. Record the answer in the specification — not only in a chat thread or a PR comment.

This applies with full force to AI agents. See [AI development rules](./ai-development-rules.md).

## 7. Changing an approved specification

Specifications are versioned with the code. To change one: update the spec in the same PR as the
implementation, set the previous version's status to `superseded` if the change is structural, and
note the reason. A spec that no longer matches the code is worse than no spec.

## 8. When architecture changes

If a change alters a boundary, a contract, or a dependency rule:

1. Write or update the ADR **before** the implementation PR, or in the same PR.
2. Update [frontend architecture](../02-architecture/frontend-architecture.md) and/or
   [dependency rules](../02-architecture/dependency-rules.md).
3. Update the enforcement in `eslint.config.js` so the rule is mechanical, not cultural.

Architecture that lives only in documentation decays. Architecture that lints, survives.
