# How do I read configuration?

Canonical example: [`src/app/config/app-config.ts`](../../src/app/config/app-config.ts) +
[`app-config.test.ts`](../../src/app/config/app-config.test.ts). Contract:
[`src/core/configuration/index.ts`](../../src/core/configuration/index.ts).

There is no separate synthetic pattern test for this one: `app-config.ts` **is** the real,
production composition-root code, and it is already exactly as small and self-contained as a pattern
test would be — writing a second, fictional version next to it would only create drift.

## What problem does this solve?

Configuration needs to be typed, validated once at startup, and impossible to read from a random
call site — a misconfigured build should fail loudly at boot, not fail mysteriously mid-session.

## Where does this code belong?

```text
.env files / CI environment
       ↓
core/configuration   readEnvironment() — the ONLY import.meta.env access in the codebase
       ↓
app/config            validates + freezes → AppConfig (this is where Zod is allowed, for parsing)
       ↓
AppServices.config    injected everywhere else
```

## Canonical example

```ts
const environmentSchema = z.object({
  VITE_API_BASE_URL: z.url('must be an absolute URL, e.g. https://api.example.com'),
  VITE_API_TIMEOUT_MS: z.coerce.number().int().min(1_000).max(120_000).optional(),
  // ...
})

export function createAppConfig(env: EnvironmentRecord = readEnvironment()): AppConfig {
  const result = zodValidator(environmentSchema).validate(env)
  if (!result.ok) throw validationError('Invalid application configuration', result.issues)
  return Object.freeze({/* ...typed, defaulted, frozen AppConfig */})
}
```

## What NOT to do

- Do not read `import.meta.env` outside `src/core/configuration/**` — lint fails everywhere else.
- Do not read `process.env` — it does not exist in the browser bundle.
- Do not add a new environment variable without three changes together: `.env.example`, the schema
  in `app-config.ts`, and the table in [README.md](../../README.md#environment-configuration).
- Do not put a secret, API key, or token in a `VITE_`-prefixed variable — everything with that
  prefix is embedded in the public JavaScript bundle.

## Why this boundary exists

If every module read `import.meta.env` directly, a misconfigured deployment would surface as
scattered, confusing runtime errors instead of one fail-fast message naming the exact offending
variable at startup.

## What happens if we replace the underlying technology?

Configuration's _shape_ (`AppConfig`) is ours and does not change. Replacing the validation library
means replacing the one adapter it already depends on — see [validation](./validation.md).
