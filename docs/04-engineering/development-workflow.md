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

## 3. Branching and commits

- Branch from the default branch: `<type>/<short-description>` (`feat/`, `fix/`, `chore/`, `docs/`,
  `refactor/`, `test/`).
- One logical change per branch. Unrelated refactors go in their own PR.
- [Conventional Commits](https://www.conventionalcommits.org/) for messages:
  `feat(core/api): support request cancellation`.
- Commit messages explain **why**; the diff already shows what.

## 4. The change lifecycle

```text
Requirement
    ↓
Specification              (docs/ — no spec, no implementation)
    ↓
Architecture decision      (ADR, if the decision is significant)
    ↓
Implementation plan        (agreed scope + touched boundaries)
    ↓
Implementation             (code + tests + doc updates)
    ↓
Automated validation       (npm run validate)
    ↓
AI review                  (see AI development rules)
    ↓
Human review
    ↓
Merge
```

For product work this is mandatory — see
[specification workflow](../06-sdd/specification-workflow.md). Purely mechanical changes (dependency
bumps, typo fixes, tooling config) may skip straight to implementation.

## 5. Pull request checklist

- [ ] Scope matches the specification/issue; no unrelated changes.
- [ ] `npm run validate` passes.
- [ ] Tests added or updated; each would fail without the change.
- [ ] No new dependency, or a new dependency justified per
      [dependency rules §6](../02-architecture/dependency-rules.md#6-third-party-dependency-policy).
- [ ] No boundary violations; no `eslint-disable` of `boundaries/*` without an approved
      justification.
- [ ] No product behaviour invented (see [product status](../01-product/product-status.md)).
- [ ] Documentation updated if architecture, contracts, or workflow changed.
- [ ] ADR added if the decision is significant.

## 6. Review standards

Reviewers check, in priority order:

1. **Boundaries** — does anything import across a forbidden edge? Does business logic now know about
   a library?
2. **Correctness** — including error paths and cancellation.
3. **Testability and tests** — could this be tested without a DOM? Is it?
4. **Necessity** — is the abstraction earning its complexity? Is the dependency needed?
5. **Clarity** — naming, module cohesion, comments explaining _why_.

AI-generated code is reviewed to the same standard as human-written code. "Claude wrote it" is not a
justification for anything.

## 7. Adding a dependency

1. Answer the six questions in
   [dependency rules §6](../02-architecture/dependency-rules.md#6-third-party-dependency-policy) in
   the PR description.
2. If it implements a stable concept, put it behind the corresponding `core/` boundary as an adapter
   — never import it from application or domain code.
3. If it is significant, add an ADR.
4. Confirm `npm run deadcode` reports no unused dependency.

## 8. Adding a feature (once requirements exist)

1. Specification exists and is approved.
2. Create `src/features/<capability>/` with only the segments actually needed.
3. Domain first (pure rules + tests), then application (use cases + ports), then infrastructure
   (adapters over `core/`), then presentation.
4. Export the deliberate public API from `index.ts` — nothing else escapes.
5. Register routes in `app/router` from the feature's public API.
6. Run `npm run validate`.

## 9. Quality gates

CI (`.github/workflows/ci.yml`) runs on every push and pull request:

```text
install → format:check → lint → verify:boundaries → typecheck → deadcode → test → build → e2e
```

Every gate is blocking. A red gate is never merged around — fix the code or fix the rule with a
reasoned change.

## 10. Environment configuration

- `.env.example` is the documented source of truth for every variable.
- `setup.sh` copies it to `.env.local` on first run; it never overwrites an existing `.env.local`.
- Adding a variable means: update `.env.example`, update the config schema in `src/app/config`, and
  document it in the README.
- **Never commit `.env.local` or any secret.** Frontend environment variables are public — they ship
  in the bundle.
