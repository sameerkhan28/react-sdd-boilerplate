# How do I persist something locally?

Canonical example: [`src/core/storage/storage.test.ts`](../../src/core/storage/storage.test.ts).
Contract: [`src/core/storage/index.ts`](../../src/core/storage/index.ts). Adapters:
[`src/core/storage/adapters/index.ts`](../../src/core/storage/adapters/index.ts).

There is no separate synthetic pattern test for this one either: `createJsonStore`'s own test suite
already demonstrates get/set/remove, error handling, and the corrupt-value fallback using a
synthetic `Preferences` fixture — a second file would duplicate it for no reason.

## What problem does this solve?

Local persistence (today: `localStorage`) is a cache/convenience, never the source of truth. Data
written by an older release, or corrupted by something outside the app, must never crash it.

## Where does this code belong?

```text
Application            createJsonStore(storage, key, validator) — typed, validated access to one key
       ↓
KeyValueStorage contract (core/storage)   — deals in strings only
       ↓ implemented by
Adapter (Web Storage today; falls back to memory when unavailable)
```

## Canonical example

```ts
const store = createJsonStore(storage, 'prefs', preferencesValidator)

store.write({ density: 'compact' })
store.read() // { density: 'compact' } — or null if absent, corrupt, or shape-mismatched
store.clear()
```

Reads never throw — an absent, unparseable, or now-invalid-shape value all read as `null`, because a
stale local value must not crash the app. Writes throw an `AppError` of kind `storage` when
persistence itself fails (e.g. quota exceeded) or the value cannot be serialised.

## What NOT to do

- Do not call `localStorage`/`sessionStorage` directly outside `src/core/storage/adapters/**` — lint
  fails everywhere else. Use `AppServices.storage`.
- Do not trust a value read from storage without validating it — an older app version, or a user's
  browser extension, can have written something else. `createJsonStore` already does this for you;
  don't bypass it with a raw `JSON.parse(storage.read(key))`.
- Do not treat local storage as durable or authoritative. It is a cache — see
  [README § What it is NOT responsible for](../../README.md#what-it-is-not-responsible-for).

## Why this boundary exists

Treating persisted data as untrusted input — the same posture as an HTTP response — means a shape
change between app versions degrades to "the cached value is gone," never a crash.

## What happens if we replace the underlying technology?

One new adapter (`core/storage/adapters/*`) implementing `KeyValueStorage`, plus one line in
`src/app/providers`. Every `createJsonStore` call site is unaffected.
