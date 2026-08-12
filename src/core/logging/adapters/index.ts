/**
 * Logger implementations. The only place `console` may be used.
 *
 * Replacing the logging provider means adding a sibling adapter here and
 * changing one line in `src/app/providers` — no application code changes.
 */
import type { LogContext, Logger, LogLevel } from '@/core/logging'
import { isLevelEnabled } from '@/core/logging'

export interface ConsoleLoggerOptions {
  /** Minimum level to emit. Anything below is dropped. */
  readonly level: LogLevel
  /** Context merged into every entry produced by this logger. */
  readonly context?: LogContext
}

function mergeContext(base: LogContext, extra: LogContext | undefined): LogContext {
  return extra === undefined ? base : { ...base, ...extra }
}

function hasEntries(context: LogContext): boolean {
  return Object.keys(context).length > 0
}

export function createConsoleLogger(options: ConsoleLoggerOptions): Logger {
  const baseContext = options.context ?? {}

  function emit(
    level: Exclude<LogLevel, 'silent'>,
    write: (message: string, ...rest: unknown[]) => void,
    message: string,
    context: LogContext | undefined,
  ): void {
    if (!isLevelEnabled(level, options.level)) {
      return
    }
    const merged = mergeContext(baseContext, context)
    if (hasEntries(merged)) {
      write(message, merged)
    } else {
      write(message)
    }
  }

  return {
    debug: (message, context) => {
      emit('debug', console.debug.bind(console), message, context)
    },
    info: (message, context) => {
      emit('info', console.info.bind(console), message, context)
    },
    warn: (message, context) => {
      emit('warn', console.warn.bind(console), message, context)
    },
    error: (message, context) => {
      emit('error', console.error.bind(console), message, context)
    },
    child: (context) =>
      createConsoleLogger({ level: options.level, context: mergeContext(baseContext, context) }),
  }
}

/** Discards everything. The default logger in tests. */
export function createNoopLogger(): Logger {
  const logger: Logger = {
    debug: () => {},
    info: () => {},
    warn: () => {},
    error: () => {},
    child: () => logger,
  }
  return logger
}
