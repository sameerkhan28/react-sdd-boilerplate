/**
 * Architecture-pattern test, not a product feature: proves how application
 * code is meant to use the `Logger` contract — injected as a parameter, never
 * imported as a concrete adapter — and what belongs in a log entry for an
 * `AppError` versus a truly unexpected failure. See frontend-architecture.md
 * §8.
 *
 * The adapter's own mechanics (level filtering, child-context merging,
 * silent mode) are already thoroughly tested in
 * `src/core/logging/adapters/console-logger.test.ts`; this file is
 * deliberately adapter-agnostic — it uses a recording fake, the same way
 * `src/test/services.ts` fakes `HttpClient`, so nothing here depends on
 * `console` at all.
 */
import { describe, expect, it } from 'vitest'

import { AppError, toAppError } from '@/core/errors'
import type { LogContext, Logger, LogLevel } from '@/core/logging'

interface RecordedEntry {
  readonly level: LogLevel
  readonly message: string
  readonly context: LogContext | undefined
}

function buildLogger(entries: RecordedEntry[], baseContext: LogContext): Logger {
  function record(level: Exclude<LogLevel, 'silent'>, message: string, context?: LogContext) {
    entries.push({
      level,
      message,
      context: context === undefined ? baseContext : { ...baseContext, ...context },
    })
  }

  return {
    debug: (message, context) => record('debug', message, context),
    info: (message, context) => record('info', message, context),
    warn: (message, context) => record('warn', message, context),
    error: (message, context) => record('error', message, context),
    // Shares `entries` with its parent: a test inspects everything a use case
    // logged, whether through the base logger or a scoped child.
    child: (context) => buildLogger(entries, { ...baseContext, ...context }),
  }
}

function createRecordingLogger(): Logger & { entries: RecordedEntry[] } {
  const entries: RecordedEntry[] = []
  return { ...buildLogger(entries, {}), entries }
}

/**
 * Stands in for a feature's `application/` layer: the logger arrives as a
 * parameter (a port), exactly like `HttpClient` — nothing here imports
 * `@/core/logging/adapters`.
 */
async function loadProbe(logger: Logger, fetchProbe: () => Promise<{ id: string }>) {
  const scoped = logger.child({ operation: 'loadProbe' })
  scoped.info('starting', { at: 'loadProbe' })

  try {
    return await fetchProbe()
  } catch (cause) {
    const error = toAppError(cause, 'unknown')
    // Only the stable, classified fields are logged — never `error.cause`,
    // which may wrap a vendor error shape or, for a storage/validation
    // failure, the raw value that failed. Compare
    // `axios-http-client.ts`'s `logger.warn('HTTP request failed', …)`.
    scoped.warn('failed', { kind: error.kind, retryable: error.retryable })
    throw error
  }
}

describe('the Logger contract, used the way application code is meant to use it', () => {
  it('logs through an injected port, never a concrete adapter', async () => {
    const logger = createRecordingLogger()

    await loadProbe(logger, () => Promise.resolve({ id: '1' }))

    expect(logger.entries).toEqual([
      { level: 'info', message: 'starting', context: { operation: 'loadProbe', at: 'loadProbe' } },
    ])
  })

  it('logs a classified AppError by its stable fields, not its raw cause', async () => {
    const logger = createRecordingLogger()
    const failure = new AppError('server', 'upstream is down', {
      cause: new Error('secret internals'),
    })

    await expect(loadProbe(logger, () => Promise.reject(failure))).rejects.toBe(failure)

    const warning = logger.entries.find((entry) => entry.level === 'warn')
    expect(warning?.context).toEqual({ operation: 'loadProbe', kind: 'server', retryable: true })
  })

  it('normalises an unexpected, non-AppError failure before logging it', async () => {
    const logger = createRecordingLogger()

    await expect(
      loadProbe(logger, () => Promise.reject(new TypeError('boom'))),
    ).rejects.toBeInstanceOf(AppError)

    const warning = logger.entries.find((entry) => entry.level === 'warn')
    expect(warning?.context).toMatchObject({ kind: 'unknown' })
  })

  it('scopes child context so a use case does not repeat itself on every call', () => {
    const logger = createRecordingLogger()
    const requestLogger = logger.child({ requestId: 'r1' })

    requestLogger.info('step one')
    requestLogger.error('step two', { detail: 'x' })

    expect(logger.entries).toEqual([
      { level: 'info', message: 'step one', context: { requestId: 'r1' } },
      { level: 'error', message: 'step two', context: { requestId: 'r1', detail: 'x' } },
    ])
  })
})
