/**
 * Logging contract.
 *
 * Application code logs through this port. The destination — console today, a
 * hosted provider later — is an adapter concern. `console` is banned everywhere
 * except `src/core/logging/adapters`.
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'silent'

/** Structured context. Never put secrets, tokens or personal data here. */
export type LogContext = Readonly<Record<string, unknown>>

export interface Logger {
  debug(message: string, context?: LogContext): void
  info(message: string, context?: LogContext): void
  warn(message: string, context?: LogContext): void
  error(message: string, context?: LogContext): void
  /** Returns a logger that merges `context` into every subsequent entry. */
  child(context: LogContext): Logger
}

const LEVEL_PRIORITY: Readonly<Record<LogLevel, number>> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: 100,
}

/** Whether `level` should be emitted when the configured minimum is `minimum`. */
export function isLevelEnabled(level: Exclude<LogLevel, 'silent'>, minimum: LogLevel): boolean {
  return LEVEL_PRIORITY[level] >= LEVEL_PRIORITY[minimum]
}
