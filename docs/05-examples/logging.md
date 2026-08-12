# How do I log something?

Canonical example: [`src/test/logging-pattern.test.ts`](../../src/test/logging-pattern.test.ts).
Contract: [`src/core/logging/index.ts`](../../src/core/logging/index.ts). Adapter:
[`src/core/logging/adapters/index.ts`](../../src/core/logging/adapters/index.ts).

## What problem does this solve?

Every part of the app needs to log, but the destination (console today, a hosted provider later) is
an infrastructure decision, and structured, consistent log entries are what make logs searchable
later.

## Where does this code belong?

The `Logger` arrives as a parameter (a port) — from `AppServices.logger`, or a `.child()` of it.
Nothing outside `src/core/logging/adapters` calls `console` directly; it is a lint error everywhere
else.

## Canonical example

```ts
// Injected, not imported — this function never touches @/core/logging/adapters
async function loadThing(logger: Logger, fetchThing: () => Promise<Thing>) {
  const scoped = logger.child({ operation: 'loadThing' })
  scoped.info('starting')
  try {
    return await fetchThing()
  } catch (cause) {
    const error = toAppError(cause, 'unknown')
    // Only the stable, classified fields — never the raw `cause`.
    scoped.warn('failed', { kind: error.kind, retryable: error.retryable })
    throw error
  }
}
```

## What NOT to do

- Do not call `console.*` outside `src/core/logging/adapters/**` — use `AppServices.logger`.
- Do not log `error.cause` or a raw vendor error object — log the classified `AppError` fields
  (`kind`, `retryable`, `status`) instead. `cause` may contain a vendor error shape you don't want
  serialised into your logs, and structured context must never carry secrets, tokens, or personal
  data (`core/logging/index.ts`).
- Do not create a new logger instance ad hoc (`createConsoleLogger(...)`) inside application code —
  that is the composition root's job. Use the one injected via `AppServices.logger`, or a `.child()`
  scoped from it.

## Why this boundary exists

Swapping the logging provider (console → a hosted service) means adding a sibling adapter and
changing one line in `src/app/providers` — not touching every call site, because every call site
depends on the `Logger` interface, never on `console` or a vendor SDK.

## What happens if we replace the underlying technology?

One new adapter in `core/logging/adapters/`, one line in `src/app/providers`. No application code
changes — it never imported `console` or a logging SDK to begin with.
