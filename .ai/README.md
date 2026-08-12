# AI Agent System

- **Status:** Authoritative for how AI agents review and implement work in this repository.
- **Last reviewed:** 2026-08-12

---

## What this is

This directory is the **operational layer** for AI-assisted work — Claude Code, Cursor, or any other
AI assistant. It does not replace anything in `docs/`; it tells an agent _how to execute_ work that
those documents already define, and _how to review_ it afterward.

**Document authority (highest to lowest):**

1. [`docs/01-product/`](../docs/01-product/product-status.md),
   [`docs/02-architecture/`](../docs/02-architecture/frontend-architecture.md) — frozen,
   authoritative
2. [`CLAUDE.md`](../CLAUDE.md) /
   [`.cursor/rules/architecture.mdc`](../.cursor/rules/architecture.mdc)
3. [`docs/06-sdd/ai-development-rules.md`](../docs/06-sdd/ai-development-rules.md) — the authority
   model and hard prohibitions every agent below inherits
4. `docs/04-engineering/` — standards, testing strategy, development workflow
5. **This directory** — the review agents and their format
6. [`docs/05-examples/`](../docs/05-examples/README.md) — canonical patterns, referenced during
   review

If an agent definition here ever conflicts with a higher document, the higher document wins — treat
that as a bug in this file and fix the file, not the behaviour.

---

## The agents

| Agent                                                    | Responsibility                                                                    | Mandatory when                                                                                                                                                         |
| -------------------------------------------------------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Specification Review](agents/specification-review.md)   | Is the specification complete and implementable, before code is written?          | A change claims to implement a written specification. Not applicable while no specs exist ([current state](../docs/06-sdd/specification-workflow.md#4-current-state)). |
| [Architecture Review](agents/architecture-review.md)     | Does the implementation respect layers, boundaries, and the technology allowlist? | Any change touching `src/` production code.                                                                                                                            |
| [Implementation Review](agents/implementation-review.md) | Is the implementation correct, maintainable, and free of hidden complexity?       | Any change touching `src/` production code beyond a one-line mechanical fix.                                                                                           |
| [Test Review](agents/test-review.md)                     | Is the change sufficiently tested — not just covered?                             | Any change that adds or changes behaviour.                                                                                                                             |
| [Dependency Review](agents/dependency-review.md)         | Is a new/changed dependency justified, approved, and correctly scoped?            | `package.json` changed.                                                                                                                                                |
| [Security Review](agents/security-review.md)             | Does the change introduce a frontend security concern?                            | The change touches rendering of untrusted content, storage, logging, or an API call site.                                                                              |
| [PR Review](agents/pr-review.md)                         | Aggregate the above (+ CI) into one final assessment; surface conflicts.          | Any PR above a trivial, single-file mechanical change.                                                                                                                 |

**Not mandatory for:** typo fixes, dependency patch bumps with no behaviour change, formatting-only
changes, documentation-only changes with no code impact. These still go through `npm run validate`
and human review — they just don't need a dedicated agent pass. When in doubt, run the
[PR Review Agent](agents/pr-review.md); it will tell you if a specialist pass was actually needed.

---

## Recommended order

```text
1.  Specification              (docs/03-specifications/, once it exists)
        ↓
2.  Specification Review Agent  — before implementation starts
        ↓
3.  Architecture decision / ADR (if the spec requires one)
        ↓
4.  Implementation              (human or AI agent, following ai-development-rules.md §3)
        ↓
5.  Automated validation        (npm run validate; Husky's pre-push already ran the fast subset)
        ↓
6.  Architecture Review Agent
        ↓
7.  Implementation Review Agent
        ↓
8.  Test Review Agent
        ↓
9.  Dependency Review Agent     (skip if package.json did not change)
        ↓
10. Security Review Agent       (skip if nothing security-relevant changed)
        ↓
11. PR Review Agent             — aggregates 6-10, checks CI, final assessment
        ↓
12. Human review                — mandatory, never replaced by any of the above
        ↓
13. Merge
```

Steps 6-10 are independent of each other and may run in any order, or in parallel — the PR Review
Agent (step 11) is what makes their combination coherent. This is the same lifecycle as
[development workflow §5](../docs/04-engineering/development-workflow.md#5-the-change-lifecycle);
this diagram only zooms into its "AI review" step.

**Scale the agents to the change, not the other way around.** A one-line copy fix does not need
eleven steps. A new `core/` contract, a new feature slice, or a new dependency does.

---

## Authority model

Full version:
[ai-development-rules.md §1](../docs/06-sdd/ai-development-rules.md#1-agent-authority-model).
Summary:

Every agent below **may** review, validate, identify issues, suggest corrections, and implement
approved work when explicitly instructed. No agent **may** invent a requirement, silently change
architecture or an ADR, add a dependency without justification, bypass validation, weaken a test,
disable an architectural rule, approve its own exception, or substitute for human PR approval.

A review agent's output is **evidence for the human reviewer**, not a decision. "The Architecture
Review Agent said PASS" is a fact you report, not a merge button.

---

## Output format

Every review agent in `agents/` produces exactly this structure:

```text
# Review

## Verdict
PASS / PASS WITH FINDINGS / BLOCKED

## Critical Findings
Findings that must block merge. Empty section ("None.") if there are none.

## Major Findings
Findings that should be fixed before merge — a human can override with a stated reason.

## Minor Findings
Acceptable as-is; should improve. Never a blocker.

## Positive Observations
What the change does well. Not padding — this is what a reviewer wouldn't need to re-verify.

## Required Actions
Concrete, numbered list of what must change before this can pass. Empty if the verdict is PASS.

## Validation
What automated evidence (npm run validate output, specific gate results) supports this review.
Never invent validation that wasn't actually run.

## Final Recommendation
One of: APPROVE / APPROVE WITH FOLLOW-UP / REQUEST CHANGES / BLOCK MERGE. One sentence why.
```

**Severity scale — Critical / Major / Minor**, used consistently across every agent (this is a
three-tier scale, not the four-tier Critical/High/Medium/Low language some teams use elsewhere —
this repo standardizes on three because that's what the section headers above name; do not invent a
fourth tier).

- **Critical** — merge must be blocked. A boundary violation, invented product behaviour, a security
  defect, a disabled test, or anything in
  [ai-development-rules.md §7](../docs/06-sdd/ai-development-rules.md#7-hard-prohibitions).
- **Major** — should be fixed before merge; a human reviewer can accept the trade-off with a stated
  reason.
- **Minor** — acceptable as-is, worth improving. Never blocks a PR by itself.

**Never report a stylistic preference as a finding.** "I would have named this differently" is not a
finding at any severity. Only report something that violates a documented rule, creates a real
defect, or measurably increases risk/complexity without justification.

---

## How to use an agent

Load the agent file into your AI assistant's context (paste it, `@`-reference it in Cursor, or point
Claude Code at the path) together with the diff or PR being reviewed, then ask it to produce the
[output format](#output-format) above. Each agent file states its own required reading — read that
first, same as the agent should.

These are prompt definitions, not executable code — there is no orchestration script that runs them
for you. Running one is a deliberate step in the workflow above, not an automatic CI gate (CI runs
`npm run validate`, which is deterministic; an AI review is a judgment pass CI cannot replace and
should not attempt to).

---

## Relationship to other docs

| Document                                                                                            | Relationship                                                                 |
| --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| [`docs/06-sdd/ai-development-rules.md`](../docs/06-sdd/ai-development-rules.md)                     | Authority model and hard prohibitions this toolkit inherits, not restates    |
| [`docs/06-sdd/specification-workflow.md`](../docs/06-sdd/specification-workflow.md)                 | The full change lifecycle this toolkit's agents plug into                    |
| [`docs/04-engineering/development-workflow.md`](../docs/04-engineering/development-workflow.md)     | Husky hooks, PR checklist, and "one source of truth" for validation commands |
| [`docs/05-examples/`](../docs/05-examples/README.md)                                                | Canonical patterns agents check implementations against                      |
| [`CLAUDE.md`](../CLAUDE.md) / [`.cursor/rules/architecture.mdc`](../.cursor/rules/architecture.mdc) | Point Claude Code / Cursor at this directory                                 |
