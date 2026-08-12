# AI Development Rules

- **Status:** Authoritative. Applies to Claude Code, Cursor, and any other AI agent working in this
  repository — including the specialized review agents in [`.ai/`](../../.ai/README.md).
- **Last reviewed:** 2026-08-12

---

## 0. The two rules that override everything else

1. **Never invent product requirements.** There is no PRD/BRD. See
   [product status](../01-product/product-status.md). If a task requires knowing what the product
   does, stop and ask.
2. **Architecture documents are authoritative.** When your instinct, your training data, or a
   popular tutorial disagrees with `docs/02-architecture/`, the documents win. If you believe a
   document is wrong, say so and propose a change — do not quietly deviate.

---

## 1. Agent authority model

AI agents — implementing, reviewing, or both — operate within a fixed authority boundary. This
applies equally to an interactive session (Claude Code, Cursor) and to the specialized review agents
in [`.ai/agents/`](../../.ai/README.md).

**AI agents may:**

- Review code, specifications, and PRs against the documents in `docs/`.
- Validate that automated gates pass and report the actual result.
- Identify issues, deviations, and risks, ranked by severity.
- Suggest corrections, including proposed ADRs.
- Implement approved work — a specification that exists, or a task the user has explicitly
  instructed — within the existing architecture.

**AI agents must never:**

- Invent product requirements, or treat their own guess as one.
- Silently change architecture, a dependency boundary, or an ADR's decision. A decision changes only
  by writing a new ADR that supersedes the old one — see
  [ADR process](../07-decisions/adr/README.md#process) — never by editing an accepted ADR in place
  or by deviating from it in code without one.
- Introduce a dependency without the justification in
  [dependency rules §6](../02-architecture/dependency-rules.md#6-third-party-dependency-policy), or
  substitute a competing library for a concern the
  [technology allowlist](../../CLAUDE.md#approved-technology-policy) already decided.
- Bypass validation, weaken a test to make it pass, or disable/soften an architectural rule
  (`eslint-disable` of `boundaries/*`, relaxed `tsconfig`, a skipped test) instead of fixing the
  underlying problem.
- Approve its own architectural exception. An agent that finds a violation in a change it authored
  reports the violation; it does not grant itself a waiver.
- Replace human review. A PASS verdict from every `.ai/` agent is evidence a human reviewer can rely
  on — it is never a substitute for the human approval every PR still requires (§5).

The full mechanical list of prohibited actions is [§7](#7-hard-prohibitions); this section is the
principle those items implement.

---

## 2. Before implementation

A task is ready to implement once it has, explicitly:

1. **A requirement** — a stated need with a named owner who can answer questions about it (there are
   none yet for product work; see [product status](../01-product/product-status.md)).
2. **A specification** — behaviour, inputs, outputs, error cases, and acceptance criteria written
   down per the [specification format](./specification-workflow.md#3-specification-format). "The
   spec is unclear so I picked something sensible" is not implementation-ready; it is a question
   that was never asked.
3. **An architecture decision**, recorded as an ADR, if the task requires one — see
   [ADRs — when to write one](../07-decisions/adr/README.md#when-to-write-one).
4. **An implementation plan**, where the change is non-trivial: agreed scope, the layers/boundaries
   it touches, any new dependency, and a test plan.

Before writing a line of code:

- **Read the relevant specifications.** At minimum:
  [product status](../01-product/product-status.md),
  [frontend architecture](../02-architecture/frontend-architecture.md),
  [dependency rules](../02-architecture/dependency-rules.md). Read the ADRs relevant to what you are
  touching.
- **Locate the correct boundary.** Which layer owns this? Which module? If you cannot answer, you
  are not ready to implement.
- **Search for an existing abstraction or reference pattern.** Prefer extending `core/api`,
  `core/errors`, `core/validation`, `core/logging`, `core/storage` over creating a parallel
  mechanism — and check [docs/05-examples](../05-examples/README.md) /
  [`src/test/README.md`](../../src/test/README.md) for a canonical example before writing a pattern
  from scratch.
- **Confirm the task is authorised.** No specification → no product implementation. Purely
  mechanical changes (dependency bumps, typo fixes, tooling config) do not need one.

## 3. During implementation

- **Follow the specification and the architecture documents** — not instinct, not a popular
  tutorial, not what would be idiomatic in a different codebase.
- **Use the approved technology for a concern the allowlist already covers.**
  [Technology allowlist](../../CLAUDE.md#approved-technology-policy); see
  [specification workflow — technology selection](./specification-workflow.md#technology-selection-is-part-of-the-implementation-plan-not-a-free-choice).
  Research how to use it; research is never permission to replace it.
- **Use the reference patterns**, not a reinvention: [docs/05-examples](../05-examples/README.md)
  has a canonical, tested example for every approved technology and every `core/` contract.
- **Respect dependency boundaries**
  ([dependency rules §3](../02-architecture/dependency-rules.md#3-layer-dependency-matrix)). Domain
  imports nothing replaceable. `core/*/adapters` is importable only from `src/app/**`. Features are
  reachable only through their `index.ts`.
- **Never introduce an architectural pattern silently.** Global state, an event bus, a DI container,
  a repository base class, a plugin system, code generation — each needs an explicit proposal and,
  if adopted, an ADR.
- **Never add a dependency without justification.** Answer the six questions in
  [dependency rules §6](../02-architecture/dependency-rules.md#6-third-party-dependency-policy)
  before installing anything. Prefer the platform.
- **Keep changes scoped to the request.** No opportunistic refactoring, no drive-by renames, no
  reformatting untouched files, no "while I was here" fixes. Note them separately instead.
- **Write tests with every behaviour change.** Domain and application logic must be testable without
  rendering the app — if your code cannot be, the design is wrong. See
  [testing strategy](../04-engineering/testing-strategy.md).
- **Update documentation and ADRs when architecture changes.** A boundary change that is not
  reflected in `docs/` and in `eslint.config.js` is incomplete work.

## 4. Before opening a PR

1. **Automated validation.** `npm run validate` — the same gates CI runs; Husky's `pre-push` already
   ran the fast subset (typecheck, architecture/dependency verification, tests) before you could
   push.
2. **AI review.** Run the [`.ai/` agents](../../.ai/README.md) appropriate to the change's size and
   risk — see that README's "mandatory vs. optional" table. At minimum, for anything touching
   architecture: the [Architecture Review Agent](../../.ai/agents/architecture-review.md). For
   anything with new test coverage to evaluate: the
   [Test Review Agent](../../.ai/agents/test-review.md).
3. **Resolve or explicitly accept every Critical/Major finding** from the agents you ran before
   opening the PR. A Minor finding or Observation may be carried into the PR description instead of
   blocking it.

## 5. During PR review

**Human review remains mandatory, unconditionally.** An `.ai/` agent verdict — including a clean
PASS from the [PR Review Agent](../../.ai/agents/pr-review.md) — is evidence for the human reviewer,
never a replacement for their approval. No PR merges on an AI verdict alone.

---

## 6. When something is unclear

- **Flag ambiguity; do not resolve it by inventing behaviour.** State precisely what is unknown,
  what depends on it, the plausible options, and your recommendation. Then implement everything that
  does _not_ depend on the answer, and say clearly what you left out and why.
- **Never encode a guess as a placeholder.** No sample entities, no example endpoints, no
  demonstration screens, no "TODO: replace with real data" fixtures in `src/`. Placeholders survive;
  that is the danger.

---

## 7. Hard prohibitions

Doing any of these is a defect regardless of how well the code is written:

- Inventing product entities, screens, routes, roles, permissions, endpoints, payloads, or copy.
- Importing a third-party library into **production** feature `domain/`, `application/` or
  `infrastructure/` code. Test files may import their test framework; production code may never
  import a test file.
- Importing `zod` outside `src/core/validation/adapters/**` and `src/app/config/**` (and the React
  Hook Form resolver exception in feature `presentation/**`, ADR-0013).
- Deriving domain types from a schema (`z.infer`, or from a generated OpenAPI type) instead of
  declaring them.
- Calling `fetch`/`axios`, `localStorage`, `console`, or reading `import.meta.env` outside their
  owning module.
- Deep-importing another feature's internals.
- Adding `eslint-disable` for a `boundaries/*` rule.
- Weakening `tsconfig` strictness, or using `any`/`as unknown as` to make an error go away.
- Deleting or skipping a failing test instead of fixing the cause.
- Substituting a competing library for a concern the
  [technology allowlist](../../CLAUDE.md#approved-technology-policy) already decided.
- Committing secrets, or putting anything sensitive in a `VITE_`-prefixed variable.
- Silently changing an ADR's decision, or an architecture/dependency-rule document, without
  following the [ADR process](../07-decisions/adr/README.md#process).
- Approving its own architectural exception, or treating an AI review verdict as a substitute for
  the human approval a PR still requires.
- Bypassing a Husky hook or a CI gate (`--no-verify`, commenting out a step) instead of fixing the
  violation or proposing a reasoned change to the rule.
- Reporting success without having run the gates.

## 8. Definition of done for an AI-authored change

- [ ] Relevant specs and ADRs read.
- [ ] Change is within the requested scope; nothing unrelated touched.
- [ ] No invented product behaviour; every assumption stated explicitly in the response.
- [ ] Boundaries respected; no new `eslint-disable`.
- [ ] Tests added/updated and meaningful (they fail without the change).
- [ ] `npm run validate` run, and the **actual** result reported — including failures.
- [ ] Relevant `.ai/` agents run for a change of this size (§4), findings resolved or explained.
- [ ] Docs/ADRs updated if architecture or contracts changed.
- [ ] Trade-offs and rejected alternatives explained for any new abstraction or dependency.

## 9. Reporting standard

Report what happened, not what should have happened.

- If a gate fails, say so and include the output. Never claim a command passed without running it.
- If you skipped part of the task, say which part and why.
- If you made an assumption, state it explicitly and mark it as an assumption.
- If you were blocked, say what would unblock you.

**AI-generated code is held to exactly the same standard as human-written code.** It gets the same
review, the same tests, and the same scrutiny about necessity. "An AI wrote it" justifies nothing.

## 10. Useful entry points

| Task                               | Start here                                                                              |
| ---------------------------------- | --------------------------------------------------------------------------------------- |
| Understand the architecture        | [frontend architecture](../02-architecture/frontend-architecture.md)                    |
| Check what may import what         | [dependency rules §3](../02-architecture/dependency-rules.md#3-layer-dependency-matrix) |
| Add a backend call                 | Feature `infrastructure/` over `AppServices.http`                                       |
| Add validation                     | `core/validation` `Validator`; business rules stay in `domain/`                         |
| Add configuration                  | `.env.example` + `src/app/config`                                                       |
| Understand a past decision         | [ADR index](../07-decisions/adr/README.md)                                              |
| Find out whether you may build it  | [specification workflow](./specification-workflow.md)                                   |
| Pick the right review agent        | [`.ai/README.md`](../../.ai/README.md)                                                  |
| See a working example of a pattern | [docs/05-examples](../05-examples/README.md)                                            |
