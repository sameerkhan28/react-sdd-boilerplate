# Development Workflow

- **Status:** Authoritative.
- **Last reviewed:** 2026-08-11

---

## 1. Daily loop

```bash
npm run dev          # Vite dev server
npm run test:watch   # tests in watch mode, in a second terminal
```

Before pushing:

```bash
npm run validate     # format → lint → boundaries → types → dead code → tests → build
```

`validate` is exactly what CI runs. If it passes locally, CI should pass.

## 2. Commands

| Command                                     | Purpose                                           |
| ------------------------------------------- | ------------------------------------------------- |
| `npm run dev`                               | Dev server with HMR                               |
| `npm run build`                             | Typecheck + production build                      |
| `npm run preview`                           | Serve the production build locally                |
| `npm run typecheck`                         | `tsc -b` across app + tooling projects            |
| `npm run lint` / `lint:fix`                 | ESLint (boundaries, type-aware rules)             |
| `npm run format` / `format:check`           | Prettier                                          |
| `npm test` / `test:watch` / `test:coverage` | Vitest                                            |
| `npm run test:e2e`                          | Playwright (run `test:e2e:install` once first)    |
| `npm run verify:boundaries`                 | Proves the architecture rules actually fire       |
| `npm run deadcode`                          | Knip — unused files, exports, dependencies        |
| `npm run validate`                          | All required quality gates (exactly what CI runs) |

## 3. Local git hooks (Husky)

Husky runs a subset of `npm run validate` automatically, so the feedback loop for the most common
mistakes is seconds, not a CI round-trip. Hooks are installed by `npm install` (via the `prepare`
script) — nothing to run by hand, and nothing that depends on a developer's machine beyond Node/npm.

| Hook         | Runs                                                                      | Why this and not more                                                                                                                                                                                     |
| ------------ | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pre-commit` | `lint-staged`: `eslint --fix` + `prettier --write`, **staged files only** | Catches formatting, lint, and boundary violations (`boundaries/dependencies` is an ESLint rule) in the files you're actually committing. Scoped to staged files so it stays fast regardless of repo size. |
| `pre-push`   | `npm run typecheck`, `npm run verify:architecture`, `npm test`            | A stronger, whole-repo gate before code leaves your machine. No `build` or `test:e2e` — those are CI's job; running them on every push would make `git push` too slow to be worth keeping.                |

Both hooks call the same npm scripts CI and `npm run validate` call — see
[§10 quality gates and one source of truth](#10-quality-gates-and-one-source-of-truth). There is
exactly one definition of "lint," "typecheck," and "architecture verification" in this repository;
Husky, CI, and a developer's terminal all invoke it the same way.

`lint-staged`'s configuration lives in `package.json` (`"lint-staged"` key) — see
[lint-staged docs](https://github.com/lint-staged/lint-staged) for the glob-to-command mapping.

**A hook failing is not a bypass-able inconvenience.** Fix the violation, or fix the rule with a
reasoned change per [dependency rules §8](../02-architecture/dependency-rules.md#8-enforcement) — do
not reach for `git commit --no-verify` / `git push --no-verify` as a routine escape hatch. If you
believe a specific commit genuinely needs to skip hooks (e.g. committing a generated file outside
normal flow), say so in the PR description.

## 4. Branching and commits

- Branch from the default branch: `<type>/<short-description>` (`feat/`, `fix/`, `chore/`, `docs/`,
  `refactor/`, `test/`).
- One logical change per branch. Unrelated refactors go in their own PR.
- [Conventional Commits](https://www.conventionalcommits.org/) for messages:
  `feat(core/api): support request cancellation`.
- Commit messages explain **why**; the diff already shows what.

## 5. The change lifecycle

```text
Requirement            PRD/BRD, stakeholder decision, defect report — none exist yet, see product status
    ↓
Specification          docs/ — no spec, no implementation
    ↓
Architecture decision  ADR, if the decision is significant
    ↓
Implementation plan    agreed scope + touched boundaries
    ↓
Implementation         code + tests + doc updates, by a human or an AI agent
    ↓
Automated validation   npm run validate (Husky's pre-push runs the fast subset already)
    ↓
AI review              .ai/ agents — see .ai/README.md for which ones and when
    ↓
Human review           mandatory; AI review never substitutes for it
    ↓
Pull request           opened against master, PR template filled in
    ↓
CI                     .github/workflows/ci.yml — the same npm scripts, from a clean checkout
    ↓
Merge
```

For product work this is mandatory — see
[specification workflow](../06-sdd/specification-workflow.md). Purely mechanical changes (dependency
bumps, typo fixes, tooling config) may skip straight to implementation. This is the one
authoritative statement of the lifecycle;
[specification workflow §2](../06-sdd/specification-workflow.md#2-the-pipeline) covers the same
stages with their exit conditions — read that when a stage's completion criteria are unclear, rather
than maintaining a second diagram here.

## 6. Pull request checklist

- [ ] Scope matches the specification/issue; no unrelated changes.
- [ ] `npm run validate` passes (Husky's `pre-push` already ran the fast subset of this).
- [ ] Tests added or updated; each would fail without the change.
- [ ] No new dependency, or a new dependency justified per
      [dependency rules §6](../02-architecture/dependency-rules.md#6-third-party-dependency-policy).
- [ ] No boundary violations; no `eslint-disable` of `boundaries/*` without an approved
      justification.
- [ ] No product behaviour invented (see [product status](../01-product/product-status.md)).
- [ ] Documentation updated if architecture, contracts, or workflow changed.
- [ ] ADR added if the decision is significant.
- [ ] Relevant [`.ai/` review agents](../../.ai/README.md) run for a change of this size — see that
      README's "mandatory vs. optional" table.
- [ ] PR description filled in per
      [`.github/pull_request_template.md`](../../.github/pull_request_template.md).

## 7. Review standards

Reviewers check, in priority order:

1. **Boundaries** — does anything import across a forbidden edge? Does business logic now know about
   a library?
2. **Correctness** — including error paths and cancellation.
3. **Testability and tests** — could this be tested without a DOM? Is it?
4. **Necessity** — is the abstraction earning its complexity? Is the dependency needed?
5. **Clarity** — naming, module cohesion, comments explaining _why_.

AI-generated code is reviewed to the same standard as human-written code. "Claude wrote it" is not a
justification for anything.

## 8. Adding a dependency

1. Answer the six questions in
   [dependency rules §6](../02-architecture/dependency-rules.md#6-third-party-dependency-policy) in
   the PR description.
2. If it implements a stable concept, put it behind the corresponding `core/` boundary as an adapter
   — never import it from application or domain code.
3. If it is significant, add an ADR.
4. Confirm `npm run deadcode` reports no unused dependency.

## 9. Adding a feature (once requirements exist)

1. Specification exists and is approved.
2. Create `src/features/<capability>/` with only the segments actually needed.
3. Domain first (pure rules + tests), then application (use cases + ports), then infrastructure
   (adapters over `core/`), then presentation.
4. Export the deliberate public API from `index.ts` — nothing else escapes.
5. Register routes in `app/router` from the feature's public API.
6. Run `npm run validate`.

## 10. Quality gates and one source of truth

CI (`.github/workflows/ci.yml`) runs on every push and pull request:

```text
install → verify:openapi → format:check → lint → verify:boundaries → verify:dependencies
  → typecheck → deadcode → test:coverage → build → (needs: quality) → e2e
```

Every gate is blocking. A red gate is never merged around — fix the code or fix the rule with a
reasoned change. Coverage is uploaded as an artifact for the same reason
[testing strategy §2](./testing-strategy.md#2-layers) gives: it is reported to find untested areas,
not a threshold CI enforces — a test file passing with low coverage is a prompt to add tests, not a
build failure.

**There is exactly one set of validation commands** — the `npm run` scripts in `package.json` — and
four things call them, never redefining the logic themselves:

```text
                    npm run scripts (package.json)
                                │
        ┌───────────┬───────────┼───────────┐
        ↓           ↓           ↓           ↓
     Husky          CI      .ai/ agents   Developer
  (pre-commit/   (ci.yml)  (cite the    (npm run validate,
   pre-push)                same commands  by hand)
                             as evidence)
```

If a gate needs to change (a new check, a relaxed rule), change it in exactly one place —
`package.json` and, if it's a boundary rule, `eslint.config.js` — and every consumer above picks it
up automatically. Never add a Husky-only or CI-only version of a check that already has an npm
script.

### Branch protection (manual GitHub setting)

CI cannot make a check _required_ by itself — GitHub's branch protection is a repository setting,
not something a workflow file can turn on. This repository does not yet have one configured. The
owner should enable, under **Settings → Branches → Branch protection rules** for `master`:

- **Require a pull request before merging** (blocks direct pushes to `master`).
- **Require status checks to pass before merging**, with `Quality gates` and `End-to-end tests` (the
  two job names in `ci.yml`) selected as required checks.
- **Require branches to be up to date before merging**, if the team wants to avoid semantic
  conflicts between an approved PR and `master` moving underneath it.

This is deliberately not automated: it is an irreversible-ish, repository-wide setting change, and
[the AI development rules](../06-sdd/ai-development-rules.md) apply the same caution to it as to any
other account/settings change.

## 11. Environment configuration

- `.env.example` is the documented source of truth for every variable.
- `setup.sh` copies it to `.env.local` on first run; it never overwrites an existing `.env.local`.
- Adding a variable means: update `.env.example`, update the config schema in `src/app/config`, and
  document it in the README.
- **Never commit `.env.local` or any secret.** Frontend environment variables are public — they ship
  in the bundle.
