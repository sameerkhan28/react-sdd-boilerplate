# ADR-0004: Enforce dependency boundaries with ESLint

- **Status:** Accepted
- **Date:** 2026-08-11
- **Deciders:** Frontend architecture

## Context

Architecture that exists only in a document decays. Every documented rule that is not checked gets
violated — usually not maliciously, but by someone in a hurry who did not know, or by an AI agent
pattern-matching on a different codebase's conventions.

Given that this project will be developed heavily with AI assistance, **unenforced rules are
effectively no rules**: an agent has no memory of a convention it did not read, but it always sees a
failing lint run.

## Decision

Enforce the [dependency rules](../../02-architecture/dependency-rules.md) mechanically, as
**errors**, using:

1. **`eslint-plugin-boundaries`** — layer/element rules:
   - `boundaries/dependencies` — the allowed-import matrix over the declared elements (`root`,
     `app`, `core`, `core-adapters`, `shared`, `feature`, `feature-segment`, `test-support`),
     including same-feature-only rules via captured values. Public-API-only access is expressed with
     `fileInternalPath: 'index.ts'` on the target selector, and third-party bans with
     `checkAllOrigins: true`.
   - `boundaries/no-unknown-files` — every file under `src/` must belong to a declared element. Note
     that `src/` has a catch-all `root` element, so this rule does not by itself stop a new
     top-level folder: containment comes from `root` being allowed to import only `app`, nothing
     being allowed to import `root`, and `knip` reporting files nothing references.

   The rules are written **exclusively as positive allow policies**, because the plugin resolves a
   matching `allow` as final: a later `disallow` cannot revoke it. Consequently a permission that is
   not written down does not exist, which is the property we want.

   The `boundaries/element-types`, `entry-point` and `external` rules were deliberately **not**
   used: they are deprecated in favour of `boundaries/dependencies`, and adopting a deprecated API
   in a new foundation buys a guaranteed breaking upgrade.

2. **`no-restricted-globals` / `no-restricted-syntax` / `no-restricted-imports`**, scoped per
   directory — `fetch`, `localStorage`, `console`, `import.meta.env`, `zod`, `react` are each
   allowed only in their owning module.
3. **`typescript-eslint` type-aware rules** for the correctness classes that types alone miss
   (`no-floating-promises`, `no-misused-promises`, `switch-exhaustiveness-check`).
4. **Knip** for unused files, exports and dependencies — dead code is a boundary problem too.
5. **`scripts/verify-boundaries.js`** — a fixture-based check that the rules above actually fire.
   This is the part most enforcement setups omit, and it is the reason they quietly stop working: a
   boundary config that has stopped matching produces exactly the same output as a codebase with no
   violations. The script asserts both directions — every documented violation is reported, and
   well-formed code is not — then removes its fixtures. Every rule added to `eslint.config.js` gets
   a fixture here; a rule with no fixture is a rule nobody is checking.

All of the above run in `npm run validate` and in CI. Boundary violations are **errors**, never
warnings: a warning is a rule nobody obeys.

`eslint-disable` of a `boundaries/*` rule requires architecture review and a comment linking to the
justification. The correct response to a wrong rule is to change the rule in a reviewed PR.

## Alternatives considered

| Option                                       | Why rejected                                                                                                                                                   |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Documentation and code review only           | Does not survive time pressure or AI contributors. Reviewers miss import lines.                                                                                |
| `dependency-cruiser`                         | Capable, but a second config language and a second runner; ESLint already runs on every file and reports in every editor.                                      |
| `eslint-plugin-import` `no-restricted-paths` | Path-glob rules only; cannot express "same feature" or "public entry point only" without becoming unreadable.                                                  |
| TypeScript project references per layer      | Enforces at the compile level but is coarse, slow to configure per feature, and cannot express entry-point rules. Worth revisiting if this becomes a monorepo. |
| Nothing (trust)                              | The failure mode this repository exists to prevent.                                                                                                            |

## Consequences

**Positive**

- Violations surface in the editor, in seconds, at the point of the mistake.
- The rules are executable documentation — they cannot drift from the docs without CI noticing.
- AI agents get immediate, unambiguous feedback instead of silently degrading the architecture.

**Negative / accepted costs**

- The `boundaries` element configuration is intricate; changing the folder layout means updating it.
  `npm run verify:boundaries` is what keeps that honest, and it must be kept in step with the
  dependency-rules document.
- Type-aware linting is slower than syntactic linting. Accepted: correctness over lint speed.

## Replacement cost

Low: the rules are configuration in `eslint.config.js`. Swapping to a different enforcement tool is
a config rewrite, not a code change.

## Revisit when

- Feature count grows enough that the element patterns become unwieldy.
- The repository becomes a monorepo (package boundaries may enforce more of this natively).
