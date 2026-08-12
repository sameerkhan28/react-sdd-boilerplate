/**
 * The single application error model.
 *
 * Every failure — transport, storage, validation, or unexpected — reaches
 * application code as an `AppError` with a stable `kind`. Application code
 * branches on `kind`; it never inspects a vendor error shape or a raw status
 * code.
 *
 * Product-specific error *behaviour* (copy, placement, retry affordances) is
 * TBD and belongs in the presentation layer.
 */
import type { ValidationIssue } from '@/core/validation'
import { describeIssues } from '@/core/validation'

export type AppErrorKind =
  /** Input or response failed validation. `issues` explains why. */
  | 'validation'
  /** The request never completed: DNS, offline, CORS, connection reset. */
  | 'network'
  /** The request exceeded its time budget. */
  | 'timeout'
  /** The caller aborted the operation. Usually not shown to the user. */
  | 'canceled'
  /** Authentication is missing or no longer valid (HTTP 401). */
  | 'unauthorized'
  /** Authenticated, but not permitted (HTTP 403). */
  | 'forbidden'
  /** The addressed resource does not exist (HTTP 404). */
  | 'not_found'
  /** The request conflicts with current state (HTTP 409, 412). */
  | 'conflict'
  /** The caller is being throttled (HTTP 429). */
  | 'rate_limited'
  /** The server failed (HTTP 5xx). */
  | 'server'
  /** Local persistence failed: quota exceeded, storage unavailable. */
  | 'storage'
  /** Anything not yet classified. Treat as a defect until proven otherwise. */
  | 'unknown'

/** Kinds where retrying the identical operation can plausibly succeed. */
const RETRYABLE_KINDS: ReadonlySet<AppErrorKind> = new Set<AppErrorKind>([
  'network',
  'timeout',
  'rate_limited',
  'server',
])

export interface AppErrorOptions {
  /** Stable machine-readable identifier, e.g. a backend error code. */
  readonly code?: string
  /** HTTP status, when the error originated from a response. */
  readonly status?: number
  /** Structured detail for `validation` errors. */
  readonly issues?: readonly ValidationIssue[]
  /** The original failure. Preserved for logging; never shown to users. */
  readonly cause?: unknown
  /** Overrides the default retryability for the kind. */
  readonly retryable?: boolean
}

export class AppError extends Error {
  override readonly name = 'AppError'
  readonly kind: AppErrorKind
  readonly code: string | undefined
  readonly status: number | undefined
  readonly issues: readonly ValidationIssue[]
  readonly retryable: boolean

  constructor(kind: AppErrorKind, message: string, options: AppErrorOptions = {}) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause })
    this.kind = kind
    this.code = options.code
    this.status = options.status
    this.issues = options.issues ?? []
    this.retryable = options.retryable ?? RETRYABLE_KINDS.has(kind)
  }
}

export function isAppError(value: unknown): value is AppError {
  return value instanceof AppError
}

/** Convenience constructor for the most common case. */
export function validationError(
  message: string,
  issues: readonly ValidationIssue[],
  options: Omit<AppErrorOptions, 'issues'> = {},
): AppError {
  return new AppError('validation', `${message}: ${describeIssues(issues)}`, {
    ...options,
    issues,
  })
}

function isDomExceptionWithName(value: unknown, name: string): boolean {
  return typeof value === 'object' && value !== null && 'name' in value && value.name === name
}

/**
 * Normalises anything thrown into an `AppError`. Adapters call this at their
 * boundary so no vendor error shape escapes into application code.
 *
 * `fallbackKind` classifies values that carry no usable signal; adapters pass
 * the kind that is most likely for their transport.
 */
export function toAppError(cause: unknown, fallbackKind: AppErrorKind = 'unknown'): AppError {
  if (isAppError(cause)) {
    return cause
  }

  if (isDomExceptionWithName(cause, 'AbortError')) {
    return new AppError('canceled', 'The operation was canceled.', { cause })
  }

  if (isDomExceptionWithName(cause, 'TimeoutError')) {
    return new AppError('timeout', 'The operation timed out.', { cause })
  }

  if (cause instanceof Error) {
    return new AppError(fallbackKind, cause.message, { cause })
  }

  return new AppError(fallbackKind, 'An unexpected error occurred.', { cause })
}
