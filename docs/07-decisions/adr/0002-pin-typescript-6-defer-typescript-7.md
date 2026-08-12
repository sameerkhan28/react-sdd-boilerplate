# ADR-0002: Pin TypeScript to 6.0.x and defer TypeScript 7

- **Status:** Accepted
- **Date:** 2026-08-11
- **Deciders:** Frontend architecture

## Context

TypeScript 7 (the native compiler port) is published as `latest` (7.0.2 at time of writing). It
offers a large compile-speed improvement.

However, `typescript-eslint` — the toolchain that provides **type-aware linting**, and with it the
boundary and correctness rules this architecture depends on — declares:

```text
peerDependencies: { typescript: ">=4.8.4 <6.1.0" }
```

as of `typescript-eslint@8.67.0`, including its canary channel. Type-aware lint rules such as
`no-floating-promises`, `no-misused-promises`, and `switch-exhaustiveness-check` require the
TypeScript type checker API, which the native port has not yet exposed to that toolchain.

Choosing TypeScript 7 today means choosing between a fast compiler and enforced architecture. The
architecture is the point of this repository.

## Decision

Pin TypeScript to **`~6.0.3`** (latest release inside the supported range) and defer TypeScript 7.

Upgrade as soon as `typescript-eslint` ships a release whose peer range admits TypeScript 7, with no
loss of type-aware rules.

## Alternatives considered

| Option                                                    | Why rejected                                                                                                                         |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| TypeScript 7 now, drop type-aware lint rules              | Trades enforced boundaries for compile speed. Compile speed is not a current pain point; unenforced architecture is a permanent one. |
| TypeScript 7 now, force-install with `--legacy-peer-deps` | Unsupported combination. Type-aware rules would crash or silently misreport, which is worse than not having them.                    |
| TypeScript 7 for `tsc`, TypeScript 6 for lint             | Two compilers, two type-checking semantics, two failure modes. Confusing and fragile for no real gain.                               |
| Stay on TypeScript 5.x                                    | 6.0.x is stable, supported by the whole toolchain, and closer to the 7.x migration path.                                             |

## Consequences

**Positive**

- The full type-aware lint rule set works, so architectural rules are mechanically enforced.
- The whole toolchain (ESLint, Vite, Vitest, Knip) is in a supported, tested combination.
- 6.0.x surfaces the deprecations that ease the eventual 7.x migration.

**Negative / accepted costs**

- We forgo the native compiler's speed improvement for now.
- The version is pinned with `~`, so it must be revisited deliberately rather than drifting.

## Replacement cost

Low and mechanical: bump `typescript` and `typescript-eslint`, run `npm run validate`, fix any
newly-reported type errors. No application code is written against compiler internals.

## Revisit when

- `typescript-eslint` publishes a release supporting TypeScript 7 — check with
  `npm view typescript-eslint peerDependencies`.
- Typecheck time becomes a measurable bottleneck in CI or local development.
