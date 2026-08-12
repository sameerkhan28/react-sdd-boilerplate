/**
 * The configuration boundary.
 *
 * `readEnvironment` is the only place in the application permitted to touch
 * `import.meta.env` (enforced by `no-restricted-syntax` in eslint.config.js).
 * Everything else receives `AppConfig` through `AppServices`.
 *
 * The *shape* of configuration lives here because it is infrastructure. The
 * *parsing and validation* live in `src/app/config`, which is the composition
 * root and may use a schema library.
 */
import type { LogLevel } from '@/core/logging'

export type AppEnvironment = 'development' | 'test' | 'production'

/** Validated, frozen application configuration. Injected via `AppServices.config`. */
export interface AppConfig {
  readonly environment: AppEnvironment
  readonly api: {
    /** Absolute base URL of the backend, without a trailing slash. */
    readonly baseUrl: string
    readonly timeoutMs: number
  }
  readonly logging: {
    readonly level: LogLevel
  }
}

/** Raw environment values, normalised to strings. Untrusted until validated. */
export type EnvironmentRecord = Readonly<Record<string, string | undefined>>

/**
 * Reads the build-time environment.
 *
 * Only `VITE_`-prefixed variables (plus Vite's own `MODE`/`DEV`/`PROD`) exist in
 * the bundle. Everything here is public — never read a secret through it.
 */
/**
 * Vite exposes strings and booleans (`DEV`, `PROD`, `SSR`). Anything else is not
 * a meaningful environment value and is dropped rather than stringified into
 * something like `[object Object]`.
 */
function normalizeValue(value: unknown): string | undefined {
  if (typeof value === 'string') {
    return value
  }
  if (typeof value === 'boolean' || typeof value === 'number') {
    return String(value)
  }
  return undefined
}

export function readEnvironment(): EnvironmentRecord {
  const raw: Record<string, unknown> = import.meta.env

  const entries = Object.entries(raw).map(([key, value]): [string, string | undefined] => [
    key,
    normalizeValue(value),
  ])

  return Object.freeze(Object.fromEntries(entries))
}
