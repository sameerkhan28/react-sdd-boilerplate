# Shared

Cross-feature, product-neutral building blocks.

Currently present:

```text
shared/
├── components/   Generic presentational components (ErrorBoundary)
└── services/     React binding for the AppServices container
```

`hooks/`, `utils/`, `types/` and `constants/` are **not created yet, on purpose**. An empty folder
is an invitation to fill it; these appear when real, reusable code exists.

## The bar for living here

Code belongs in `shared/` only if **all three** are true:

1. **Genuinely reusable** — needed by more than one feature, for the same reason. Two call sites
   that merely look alike is not reuse.
2. **Stable** — its contract will not churn with product decisions.
3. **Unowned** — no single feature is its natural owner.

And it must never contain product-specific business logic, product vocabulary, or feature-specific
state.

**Default to feature ownership.** Duplication between two features is cheaper than a premature
shared abstraction that later has to be un-shared. Promote on the _third_ use, or when a genuine
platform concern appears.

## Rules (enforced by lint)

- `shared/` may import `@/core/*` public contracts.
- `shared/` may **never** import `features/` or `app/`.
- Each module (`shared/<module>/`) exposes its public API through `index.ts`; that is the only file
  others may import.
- No `utils.ts` / `helpers.ts` / `common.ts` grab-bags. Name the module after what it does.

See [dependency rules §7](../../docs/02-architecture/dependency-rules.md#7-shared-code-rules).
