# Developer Onboarding

Welcome. This gets you from a clean machine to a running, validated checkout, and then explains
enough of the architecture that your first PR lands cleanly.

---

## 1. Prerequisites

| Requirement | Version                                | Check           |
| ----------- | -------------------------------------- | --------------- |
| Node.js     | `^20.19.0 \|\| ^22.13.0 \|\| >=24.0.0` | `node -v`       |
| npm         | `>=10`                                 | `npm -v`        |
| Git         | any recent                             | `git --version` |

The Node range is enforced by `engines` in `package.json` and re-checked by `setup.sh`. If you use a
version manager, `.nvmrc` pins the version this project was validated against:

```bash
nvm use
```

## 2. Setup

```bash
git clone <repository>
cd react-app
./setup.sh
```

`setup.sh` is idempotent — run it any time (after pulling, after switching branches, when something
feels broken). It will:

1. Verify Node, npm, and the required Node version range
2. Install dependencies (`npm ci` when the lockfile matches, otherwise `npm install`)
3. Create `.env.local` from `.env.example` **only if it does not already exist**
4. Run format check, lint, boundary verification, typecheck, dead-code check, unit + component
   tests, and a production build
5. Report exactly which step failed, and how to re-run just that step

Useful flags:

```bash
./setup.sh --help            # show all options
./setup.sh --skip-validation # install + env only (fastest path to a running dev server)
./setup.sh --with-e2e        # also install the Playwright Chromium browser (~150MB)
./setup.sh --ci              # non-interactive, strict lockfile install
```

`setup.sh` never overwrites your `.env.local` and never installs anything outside the project
directory except, with `--with-e2e`, Playwright's browser cache.

`npm install`/`npm ci` (including the one `setup.sh` runs) also installs two Husky git hooks — see
[development workflow §3](./development-workflow.md#3-local-git-hooks-husky). There is nothing extra
to run; they're active from your very first commit.

## 3. Run it

```bash
npm run dev
```

You will see a placeholder page stating that the application shell is running and that no product
routes are registered. That is correct: there are **no product requirements yet**, so there is no
product UI. See [product status](../01-product/product-status.md).

## 4. Read these, in this order

1. [Product status](../01-product/product-status.md) — **10 minutes, non-negotiable.** Explains why
   the app is empty and what you must not invent.
2. [Frontend architecture](../02-architecture/frontend-architecture.md) — the layers, the
   composition root, the feature model.
3. [Dependency rules](../02-architecture/dependency-rules.md) — what may import what, and which
   globals are banned outside their owning module.
4. [Coding standards](./coding-standards.md)
5. [Testing strategy](./testing-strategy.md)
6. [Development workflow](./development-workflow.md)
7. [Specification workflow](../06-sdd/specification-workflow.md) — how work gets authorised.
8. [ADRs](../07-decisions/adr/README.md) — why the stack is what it is.
9. [Reference examples](../05-examples/README.md) — how to use each approved technology, once you
   have an approved specification to use it for.
10. [`.ai/README.md`](../../.ai/README.md) — the review agents, once you're preparing a PR.

If you use Claude Code or Cursor, also read
[AI development rules](../06-sdd/ai-development-rules.md). The repository's `CLAUDE.md` points
agents at these documents automatically, as does `.cursor/rules/architecture.mdc` for Cursor.

## 5. The mental model in one minute

```text
main.tsx  →  app/  (composition root: builds config + adapters, provides them)
                ↓
           AppServices { config, http, logger, storage }
                ↓
           features/<capability>/
              presentation/   React — the only layer that knows about the UI
              application/    use cases — framework-free, receives ports
              domain/         business rules — pure, imports nothing
              infrastructure/ adapters — the only layer that knows about the network
```

Three things to internalise:

1. **`app/` is the only place that constructs concrete adapters.** Everything else receives them.
2. **Business logic imports nothing replaceable.** No React, no Zod, no HTTP client. That is what
   lets us swap technology later without rewriting rules.
3. **A feature's `index.ts` is its public API.** Nothing outside it may be imported by anyone else.

## 6. Where things live

| I want to…                     | Go to                                                                                             |
| ------------------------------ | ------------------------------------------------------------------------------------------------- |
| Call the backend               | Feature `infrastructure/`, using `AppServices.http` — [example](../05-examples/http-api.md)       |
| Read an environment variable   | `src/app/config` (never `import.meta.env` elsewhere) — [example](../05-examples/configuration.md) |
| Log something                  | `AppServices.logger` (never `console`) — [example](../05-examples/logging.md)                     |
| Persist something locally      | `AppServices.storage` (never `localStorage`) — [example](../05-examples/storage.md)               |
| Validate untrusted input       | `core/validation` `Validator` (Zod adapter at the edge) — [example](../05-examples/validation.md) |
| Express a business rule        | Feature `domain/` — plain TypeScript, no libraries                                                |
| Fetch/mutate server data       | `presentation/` hook over `application/` — [example](../05-examples/tanstack-query.md)            |
| Manage client/UI state         | Zustand vanilla store + React binding split — [example](../05-examples/zustand.md)                |
| Build a form                   | React Hook Form + Zod resolver — [example](../05-examples/forms.md)                               |
| Add a page/route               | Feature `presentation/routes`, registered in `app/router` — [example](../05-examples/routing.md)  |
| Add a reusable component       | Feature-local first; `shared/components` only once reuse is proven                                |
| Handle an error                | `AppError` from `core/errors`; branch on `kind` — [example](../05-examples/error-handling.md)     |
| Add translated copy            | `useTranslation()`/`t()` in `presentation/` — [example](../05-examples/i18n.md)                   |
| Review a PR / pick an AI agent | [`.ai/README.md`](../../.ai/README.md)                                                            |

## 7. Your first change

1. Confirm a specification exists (or that the change is mechanical).
2. Branch: `git checkout -b feat/<something>`.
3. Write the test first where practical — domain and application logic need no DOM.
4. `npm run validate`. (Husky's `pre-commit`/`pre-push` already ran a fast subset of this for you.)
5. Run the relevant [`.ai/` review agents](../../.ai/README.md) for a change of this size.
6. Open a PR — the [template](../../.github/pull_request_template.md) fills in automatically —
   against the checklist in
   [development workflow §6](./development-workflow.md#6-pull-request-checklist).

## 8. Troubleshooting

| Symptom                                        | Cause                                       | Fix                                                                                                                                                |
| ---------------------------------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `setup.sh: Permission denied`                  | Executable bit lost                         | `chmod +x setup.sh`                                                                                                                                |
| `EBADENGINE` warnings on install               | Node version outside the supported range    | `nvm use`, then re-run `./setup.sh`                                                                                                                |
| `boundaries/dependencies` lint error           | You imported across a forbidden edge        | Read the message, then [dependency rules §3](../02-architecture/dependency-rules.md#3-layer-dependency-matrix). Fix the design, not the lint rule. |
| `no-restricted-globals: fetch`                 | Direct network call outside the API adapter | Use `AppServices.http`                                                                                                                             |
| `Invalid application configuration` on boot    | A required env var is missing or malformed  | Compare `.env.local` with `.env.example`; the error names the variables                                                                            |
| `no-restricted-syntax: import.meta.env`        | Environment read outside its module         | Declare it in `src/app/config`, read `AppServices.config`                                                                                          |
| `verify:boundaries` fails after a rename       | Element patterns no longer match            | Update `elements` in `eslint.config.js` **and** the dependency-rules doc                                                                           |
| Playwright: "browser not installed"            | Chromium not downloaded                     | `npm run test:e2e:install`                                                                                                                         |
| Types resolve in the editor but `tsc -b` fails | Stale build info                            | `rm -rf node_modules/.tmp && npm run typecheck`                                                                                                    |
| Editor doesn't resolve `@/…`                   | Wrong TS project selected                   | Point your editor's TypeScript version at the workspace copy                                                                                       |

## 9. Asking for a decision

If a task cannot be completed without knowing product behaviour, **stop and ask**. Do not guess, do
not add a placeholder that encodes a guess. That is the single most important rule in this
repository right now — see [product status §3](../01-product/product-status.md#3-binding-rules).
