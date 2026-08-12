# Product Status

- **Status:** No approved product requirements exist.
- **Last reviewed:** 2026-08-11
- **Owner:** Frontend architecture

---

## 1. Current state

There is **no approved PRD or BRD** for this application at this time.

This repository currently contains an **engineering foundation only**. It contains no product
functionality, and none may be added until requirements are approved and specified.

## 2. What is therefore unknown

The following are **TBD** and must not be inferred, guessed, or invented by any human or AI
contributor:

| Area                                               | Status |
| -------------------------------------------------- | ------ |
| Business capabilities                              | TBD    |
| Domain entities and vocabulary                     | TBD    |
| Screens, pages, layouts                            | TBD    |
| Navigation and information architecture            | TBD    |
| User journeys and workflows                        | TBD    |
| Business rules and validation rules                | TBD    |
| Roles, permissions, authorization model            | TBD    |
| Authentication mechanism and session model         | TBD    |
| Backend API endpoints, payloads, error codes       | TBD    |
| Product-specific state and caching requirements    | TBD    |
| Product-specific error presentation and copy       | TBD    |
| Internationalization / localization requirements   | TBD    |
| Accessibility conformance target (e.g. WCAG level) | TBD    |
| Analytics events and product metrics               | TBD    |
| Browser/device support matrix                      | TBD    |
| Design system / component library selection        | TBD    |

## 3. Binding rules

1. **Product behavior must not be inferred.** Absence of a requirement is not permission to invent
   one.
2. **Assumptions are never requirements.** No developer and no AI agent may treat an assumption, an
   example, or a placeholder as approved product behavior.
3. **No fake examples.** Do not add demonstration features, sample domain entities, or mock screens
   "to show the structure". Such code reliably becomes accidental architecture.
4. **Engineering may proceed independently.** Concerns that are genuinely product-independent (build
   tooling, type safety, HTTP transport, error modelling, configuration, logging, testing, CI) are
   solved now.
5. **Product-dependent decisions are deferred, not guessed.** Where an extension point is required,
   a generic infrastructure-level abstraction is provided and the product-specific portion is marked
   TBD in this document and in the relevant architecture document.
6. **Ambiguity is escalated, not resolved locally.** If a task cannot be completed without a product
   decision, the contributor must stop and request the decision. See
   [Specification workflow](../06-sdd/specification-workflow.md).

## 4. What happens when the PRD/BRD arrives

1. Requirements are converted into specifications under `docs/03-specifications/` (directory to be
   created at that time) following the
   [specification workflow](../06-sdd/specification-workflow.md).
2. This document is updated to point at the approved requirement source of record.
3. Product-dependent architecture decisions currently deferred are made and recorded as ADRs under
   `docs/07-decisions/adr/`. The known open decisions are tracked in
   [ADR-0009: Deferred product-dependent decisions](../07-decisions/adr/0009-deferred-product-dependent-decisions.md).
4. Features are implemented under `src/features/<feature>/` per the
   [frontend architecture](../02-architecture/frontend-architecture.md).

## 5. Related documents

- [Frontend architecture](../02-architecture/frontend-architecture.md)
- [Dependency rules](../02-architecture/dependency-rules.md)
- [Specification workflow](../06-sdd/specification-workflow.md)
- [AI development rules](../06-sdd/ai-development-rules.md)
