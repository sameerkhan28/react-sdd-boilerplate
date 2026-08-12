<!--
This template exists so a reviewer can see, at a glance, what changed and what was verified —
not to be filled in mechanically. Delete a section only if it genuinely does not apply and say why.
The authoritative checklist this mirrors: docs/04-engineering/development-workflow.md §6.
-->

## Summary

One or two sentences: what changed, and why. Link the specification/ADR/issue this implements, if
any.

## Scope

- [ ] This PR is one logical change. Unrelated refactors are in a separate PR.
- [ ] No product behaviour was invented — see [product status](docs/01-product/product-status.md).
      (Not applicable if this is purely engineering/tooling work.)

## Architecture

- [ ] No boundary violations (`npm run lint` / `verify:boundaries` clean); no new `eslint-disable`
      of a `boundaries/*` rule.
- [ ] No new dependency, or one justified per
      [dependency rules §6](docs/02-architecture/dependency-rules.md#6-third-party-dependency-policy).
- [ ] ADR added if this is a significant architecture decision.

## Validation

Ran `npm run validate` locally (the same gates CI runs) — or note below which gate could not be run
and why:

- [ ] Format, lint, typecheck, architecture/dependency verification, OpenAPI verification
- [ ] Unit/component tests — new/updated, and each would fail without this change
- [ ] Production build
- [ ] E2E, if this touches the application shell or routing

## AI review

- [ ] Relevant [`.ai/` review agents](.ai/README.md) were run for a change of this size (see that
      README's "mandatory vs. optional" table), and their findings are resolved or explained below.

## Documentation

- [ ] Docs/ADRs updated if architecture, contracts, or workflow changed.

## Notes for the reviewer

Anything a human reviewer should specifically look at, or any assumption made that should be
double-checked.
