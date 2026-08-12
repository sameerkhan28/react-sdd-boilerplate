/**
 * Builds the typed, validated `AppConfig` from the raw environment.
 *
 * This is the only consumer of the environment besides `core/configuration`
 * itself, and — with the validation adapter — one of only two places allowed to
 * import Zod. Configuration is validated once, at startup, and fails fast: a
 * misconfigured build should not reach a user as a mysterious runtime error.
 */
import { z } from 'zod'

import type { AppConfig, AppEnvironment, EnvironmentRecord } from '@/core/configuration'
import { readEnvironment } from '@/core/configuration'
import { validationError } from '@/core/errors'
import { zodValidator } from '@/core/validation/adapters'

const DEFAULT_TIMEOUT_MS = 15_000
const MIN_TIMEOUT_MS = 1_000
const MAX_TIMEOUT_MS = 120_000

const environmentSchema = z.object({
  VITE_APP_ENV: z.enum(['development', 'test', 'production']).optional(),
  VITE_API_BASE_URL: z.url('must be an absolute URL, e.g. https://api.example.com'),
  VITE_API_TIMEOUT_MS: z.coerce.number().int().min(MIN_TIMEOUT_MS).max(MAX_TIMEOUT_MS).optional(),
  VITE_LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error', 'silent']).optional(),
  MODE: z.string().optional(),
})

const environmentValidator = zodValidator(environmentSchema)

function resolveEnvironment(
  declared: AppEnvironment | undefined,
  mode: string | undefined,
): AppEnvironment {
  if (declared !== undefined) {
    return declared
  }
  if (mode === 'production' || mode === 'test') {
    return mode
  }
  return 'development'
}

/**
 * Throws `AppError` of kind `validation` when the environment is unusable. The
 * message names every offending variable, so a failing deployment is
 * diagnosable from the console alone.
 */
export function createAppConfig(env: EnvironmentRecord = readEnvironment()): AppConfig {
  const result = environmentValidator.validate(env)

  if (!result.ok) {
    throw validationError('Invalid application configuration', result.issues)
  }

  const parsed = result.value
  const environment = resolveEnvironment(parsed.VITE_APP_ENV, parsed.MODE)

  return Object.freeze({
    environment,
    api: Object.freeze({
      baseUrl: parsed.VITE_API_BASE_URL.replace(/\/+$/, ''),
      timeoutMs: parsed.VITE_API_TIMEOUT_MS ?? DEFAULT_TIMEOUT_MS,
    }),
    logging: Object.freeze({
      level: parsed.VITE_LOG_LEVEL ?? (environment === 'production' ? 'warn' : 'debug'),
    }),
  })
}
