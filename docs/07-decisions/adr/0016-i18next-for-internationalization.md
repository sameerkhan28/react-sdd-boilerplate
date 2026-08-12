# ADR-0016: i18next + react-i18next for internationalization

- **Status:** Accepted
- **Date:** 2026-08-11
- **Deciders:** Frontend architecture

## Context

`ADR-0009` (item 10) flagged internationalization as a **high-retrofit-cost** concern that should be
decided and established early, before significant UI accumulates hard-coded strings — unlike most of
the other deferred items, where waiting costs little. The technology policy adopted in this pass
decides it now, ahead of any product UI existing: **i18next + react-i18next**.

## Decision

An i18next instance is constructed at the composition root (`src/app/providers/create-i18n.ts`) — a
factory, exactly like `createAppServices` and `createQueryClient`, not the module-level default
singleton `i18next` itself exports. This keeps it consistent with "no module-level side effects
outside `main.tsx`" (`coding-standards.md` §4) and lets tests construct their own isolated instance
(`createTestI18n()`) instead of sharing global i18next state across test files.

Provided to the tree via `I18nextProvider` inside `AppProviders`, threaded as an explicit prop — the
same pattern `queryClient` and `services` already use.

**Business/domain logic never imports i18next.** It produces stable, semantic values —
`AppError.kind`, validation issue codes, application-level outcomes — and presentation alone decides
how those become user-facing text. Concretely:

```text
Avoid:    throw new Error(t('some.translation.key'))          // inside domain/application
Prefer:   throw new AppError('validation', 'stable message')  // domain/application
          presentation: t(errorCopyFor(error.kind))            // presentation only
```

This is the same shape as ADR-0006's validation split and ADR-0013's forms split: a layer produces a
stable, technical result; presentation alone is responsible for how a human sees it.

### What is, and is not, translated

Translated: presentation copy — headings, body text, button labels. **Not** translated: log
messages, `AppError.kind` values, file paths, other technical diagnostics — these are identifiers
for code and operators, not language for users, and translating them would only make logs harder to
grep across languages.

### Proof, not just plumbing

The three pieces of copy that already existed — `ShellPlaceholder`, `NotFoundRoute`,
`RootErrorFallback` — were migrated to translation keys (`src/app/providers/i18n-resources.ts`,
namespace `app`) as part of this decision, rather than left as a theoretical seam. This is existing
infrastructure copy being properly externalised, not new product copy — no product requirement was
invented to justify it (product-status.md).

### Deterministic tests

i18next resolves synchronously when initialised with inline `resources` and no backend plugin —
confirmed by reading i18next's own source during implementation, and by an isolated probe test
before relying on it — so every existing render-based component test kept working unchanged, with no
`waitFor` added anywhere. `src/test/i18n.ts` provides `createTestI18n()`, a fresh instance per test
for the same isolation reasoning as `createTestQueryClient()`.

## Alternatives considered

| Option                                                  | Why rejected                                                                                                                                                                               |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| react-intl / FormatJS                                   | Not the decided technology; i18next's plugin ecosystem and namespace model fit the composition-root factory pattern already used throughout this foundation.                               |
| Lingui                                                  | Same reasoning; also introduces a compile-time extraction step this foundation does not yet need.                                                                                          |
| Deferring i18n further (as ADR-0009 originally left it) | Explicitly what ADR-0009 flagged as the wrong call for this specific item — high retrofit cost is the reason to decide it now, before UI accumulates un-externalised strings.              |
| Using the global `i18next` singleton directly           | Would be a module-level side effect at import time and would make tests share instance state; the factory pattern avoids both, consistent with every other composition-root artifact here. |

## Consequences

**Positive**

- The retrofit-cost risk ADR-0009 identified is closed while the UI surface is still small (three
  components) rather than large.
- Domain/application logic has no dependency on translation at all — verified by the same boundary
  mechanism as every other framework-coupled package (`no-restricted-imports` bans
  `i18next`/`react-i18next` from `core/`; the general third-party ban already excludes them from
  `domain/`/`application/`/`infrastructure/`).
- Existing component tests needed zero changes to their assertions — the rendered English text is
  identical, because the translations _are_ that same text, now externalised.

**Negative / accepted costs**

- Only one locale (`en`) exists. No language-switching UI, no locale-detection strategy — both are
  product decisions (product-status.md) with nothing to build against yet.
- `<Trans>` is used for the one string containing embedded markup (`shell.readDocsHint`); this
  pattern needs to be learned by whoever adds the next one.

## Replacement cost

Replacing i18next: the factory (`create-i18n.ts`) and the `I18nextProvider` wiring change; resource
files and the components that call `useTranslation()`/`t()` change in mechanical, find-and-replace
ways. Domain and application logic are entirely unaffected, because they never imported it.

## Revisit when

- A second locale is required — decide locale-detection and switching-UI strategy then, as a product
  decision, not preemptively here.
- Real product copy exists and namespace/key conventions need to scale beyond the single `app`
  namespace this ADR establishes.
