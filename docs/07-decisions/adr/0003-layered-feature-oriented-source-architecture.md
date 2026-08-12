# ADR-0003: Layered, feature-oriented source architecture

- **Status:** Accepted
- **Date:** 2026-08-11
- **Deciders:** Frontend architecture

## Context

The application will grow to an unknown but large size, developed by multiple people and AI agents
in parallel. Two failure modes dominate large React codebases:

1. **Type-first foldering** (`components/`, `hooks/`, `services/`, `models/`) — every feature is
   smeared across every folder. Nothing can be reasoned about, owned, or deleted as a unit.
2. **Textbook Clean Architecture everywhere** — interfaces, use-case classes, mappers and factories
   for CRUD screens. Ceremony without benefit; contributors route around it.

We need feature isolation and replaceability without paying enterprise-pattern tax on day one.

## Decision

Two axes.

**Axis 1 — top-level partition by responsibility:**

```text
src/app/       composition root: config, providers, router
src/core/      technical capability boundaries (api, errors, logging, storage, validation, …)
src/shared/    product-neutral reusable code
src/features/  product capabilities
```

**Axis 2 — inside a feature, partition by layer:**

```text
features/<capability>/
├── domain/          pure business rules, no imports
├── application/     use cases + ports, framework-free
├── infrastructure/  adapters over core/*
├── presentation/    React
└── index.ts         public API
```

With two deliberate limits on the ceremony:

- **Segments are created only when used.** A presentation-only capability contains `presentation/`
  and nothing else. Empty segments are a lint-visible smell, not a template.
- **Layers are folders and rules, not base classes.** No `UseCase` interface, no `BaseRepository`,
  no mapper hierarchy. A use case is an exported function; a port is an interface.

## Alternatives considered

| Option                                                                 | Why rejected                                                                                      |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Flat type-first folders                                                | Does not scale; no ownership boundary; no way to delete a capability.                             |
| Full Clean/Hexagonal architecture with DI container, entities, mappers | Complexity with no consumer. Contradicts "simple by default"; would be worked around.             |
| Feature folders with no internal layering                              | Business logic reliably ends up inside components, which is exactly the coupling we must prevent. |
| Atomic Design for components                                           | Orthogonal, and a design-system decision — TBD until a UI library and designs exist.              |

## Consequences

**Positive**

- A capability is one folder: reviewable, ownable, testable, deletable.
- Business logic is physically separated from React and from IO, so it is unit-testable and survives
  technology changes.
- Parallel work (human or AI) has clear, non-overlapping edit surfaces.
- The structure is mechanically enforceable (see
  [ADR-0004](./0004-enforce-dependency-boundaries-with-eslint.md)).

**Negative / accepted costs**

- More folders per feature than a naive layout; contributors must know where things go (documented
  in [onboarding](../../04-engineering/onboarding.md)).
- Requires judgement about what belongs in `shared/` vs a feature. Mitigated by the promote-on-
  third-use rule in
  [dependency rules §7](../../02-architecture/dependency-rules.md#7-shared-code-rules).

## Replacement cost

Moving to a different structure is a mechanical move of files plus a rewrite of the lint element
patterns. No behaviour changes.

## Revisit when

- The first real features exist and the segment model proves too heavy or too light.
- The repository becomes a monorepo and `core/`/`shared/` want to become packages.
