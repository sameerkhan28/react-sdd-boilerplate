# AI Development Rules

- **Status:** Authoritative. Applies to Claude Code, Cursor, and any other AI agent working in this
  repository.
- **Last reviewed:** 2026-08-11

---

## 0. The two rules that override everything else

1. **Never invent product requirements.** There is no PRD/BRD. See
   [product status](../01-product/product-status.md). If a task requires knowing what the product
   does, stop and ask.
2. **Architecture documents are authoritative.** When your instinct, your training data, or a
   popular tutorial disagrees with `docs/02-architecture/`, the documents win. If you believe a
   document is wrong, say so and propose a change — do not quietly deviate.

---

## 1. Before writing code

1. **Read the relevant specifications first.** At minimum:
   [product status](../01-product/product-status.md),
   [frontend architecture](../02-architecture/frontend-architecture.md),
   [dependency rules](../02-architecture/dependency-rules.md). Read the ADRs relevant to what you
   are touching.
2. **Locate the correct boundary before you write a line.** Which layer owns this? Which module? If
   you cannot answer, you are not ready to implement.
3. **Search for an existing abstraction.** Prefer extending `core/api`, `core/errors`,
   `core/validation`, `core/logging`, `core/storage` over creating a parallel mechanism.
4. **Confirm the task is authorised.** No specification → no product implementation.

## 2. While writing code

5. **Respect dependency boundaries**
   ([dependency rules §3](../02-architecture/dependency-rules.md#3-layer-dependency-matrix)). Domain
   imports nothing replaceable. `core/*/adapters` is importable only from `src/app/**`. Features are
   reachable only through their `index.ts`.
6. **Never introduce an architectural pattern silently.** Global state, an event bus, a DI
   container, a repository base class, a plugin system, code generation — each needs an explicit
   proposal and, if adopted, an ADR.
7. **Never add a dependency without justification.** Answer the six questions in
   [dependency rules §6](../02-architecture/dependency-rules.md#6-third-party-dependency-policy) in
   your response, before installing anything. Prefer the platform.
8. **Explain trade-offs when you introduce an abstraction.** State what changes behind it, what it
   costs, and what you rejected. An abstraction with no expected change behind it is
   over-engineering — do not add it.
9. **Keep changes scoped to the request.** No opportunistic refactoring, no drive-by renames, no
   reformatting untouched files, no "while I was here" fixes. Note them separately instead.
10. **Never bypass validation because a task looks simple.** Run the gates. "It's a one-line change"
    is how boundaries erode.
11. **Write tests with behaviour changes.** Domain and application logic must be testable without
    rendering the app — if your code cannot be, the design is wrong. See
    [testing strategy](../04-engineering/testing-strategy.md).
12. **Update documentation when architecture changes.** A boundary change that is not reflected in
    `docs/` and in `eslint.config.js` is incomplete work.

## 3. When something is unclear

13. **Flag ambiguity; do not resolve it by inventing behaviour.** State precisely what is unknown,
    what depends on it, the plausible options, and your recommendation. Then implement everything
    that does _not_ depend on the answer, and say clearly what you left out and why.
14. **Never encode a guess as a placeholder.** No sample entities, no example endpoints, no
    demonstration screens, no "TODO: replace with real data" fixtures in `src/`. Placeholders
    survive; that is the danger.

---

## 4. Hard prohibitions

Doing any of these is a defect regardless of how well the code is written:

- Inventing product entities, screens, routes, roles, permissions, endpoints, payloads, or copy.
- Importing a third-party library into **production** feature `domain/`, `application/` or
  `infrastructure/` code. Test files may import their test framework; production code may never
  import a test file.
- Importing `zod` outside `src/core/validation/adapters/**` and `src/app/config/**`.
- Deriving domain types from a schema (`z.infer`) instead of declaring them.
- Calling `fetch`, `localStorage`, `console`, or reading `import.meta.env` outside their owning
  module.
- Deep-importing another feature's internals.
- Adding `eslint-disable` for a `boundaries/*` rule.
- Weakening `tsconfig` strictness, or using `any`/`as unknown as` to make an error go away.
- Deleting or skipping a failing test instead of fixing the cause.
- Committing secrets, or putting anything sensitive in a `VITE_`-prefixed variable.
- Reporting success without having run the gates.

## 5. Definition of done for an AI-authored change

- [ ] Relevant specs and ADRs read.
- [ ] Change is within the requested scope; nothing unrelated touched.
- [ ] No invented product behaviour; every assumption stated explicitly in the response.
- [ ] Boundaries respected; no new `eslint-disable`.
- [ ] Tests added/updated and meaningful (they fail without the change).
- [ ] `npm run validate` run, and the **actual** result reported — including failures.
- [ ] Docs/ADRs updated if architecture or contracts changed.
- [ ] Trade-offs and rejected alternatives explained for any new abstraction or dependency.

## 6. Reporting standard

Report what happened, not what should have happened.

- If a gate fails, say so and include the output. Never claim a command passed without running it.
- If you skipped part of the task, say which part and why.
- If you made an assumption, state it explicitly and mark it as an assumption.
- If you were blocked, say what would unblock you.

**AI-generated code is held to exactly the same standard as human-written code.** It gets the same
review, the same tests, and the same scrutiny about necessity. "An AI wrote it" justifies nothing.

## 7. Useful entry points

| Task                              | Start here                                                                              |
| --------------------------------- | --------------------------------------------------------------------------------------- |
| Understand the architecture       | [frontend architecture](../02-architecture/frontend-architecture.md)                    |
| Check what may import what        | [dependency rules §3](../02-architecture/dependency-rules.md#3-layer-dependency-matrix) |
| Add a backend call                | Feature `infrastructure/` over `AppServices.http`                                       |
| Add validation                    | `core/validation` `Validator`; business rules stay in `domain/`                         |
| Add configuration                 | `.env.example` + `src/app/config`                                                       |
| Understand a past decision        | [ADR index](../07-decisions/adr/README.md)                                              |
| Find out whether you may build it | [specification workflow](./specification-workflow.md)                                   |
