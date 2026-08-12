/**
 * The application-facing validation contract.
 *
 * Two different jobs live behind this one contract:
 *
 *  - **Parsing** untrusted input (HTTP responses, environment variables, stored
 *    values) into typed values. A schema library does this well — see
 *    `./adapters`.
 *  - **Business rules**, which are pure functions and must not depend on any
 *    library. Use `fromRules` for those.
 *
 * See ADR-0006 and docs/02-architecture/dependency-rules.md §5.
 */

/** A single reason why a value is invalid. Transport- and library-neutral. */
export interface ValidationIssue {
  /** Location of the offending value, e.g. `['api', 'timeoutMs']`. Empty for the root value. */
  readonly path: readonly (string | number)[]
  /** Human-readable description. Not user-facing copy — presentation owns that. */
  readonly message: string
  /** Stable machine-readable identifier, when the caller needs to branch on the reason. */
  readonly code?: string
}

export type ValidationResult<TValue> =
  | { readonly ok: true; readonly value: TValue }
  | { readonly ok: false; readonly issues: readonly ValidationIssue[] }

/**
 * Turns an untrusted input into a typed value, or explains why it cannot.
 * Implementations must never throw for invalid input — that is what `ok: false`
 * is for.
 */
export interface Validator<TValue, TInput = unknown> {
  validate(input: TInput): ValidationResult<TValue>
}

/** A single business rule: returns an issue when the value violates it. */
export type Rule<TValue> = (value: TValue) => ValidationIssue | null

export function valid<TValue>(value: TValue): ValidationResult<TValue> {
  return { ok: true, value }
}

export function invalid<TValue>(issues: readonly ValidationIssue[]): ValidationResult<TValue> {
  return { ok: false, issues }
}

export function issue(
  message: string,
  options: { path?: readonly (string | number)[]; code?: string } = {},
): ValidationIssue {
  return {
    path: options.path ?? [],
    message,
    ...(options.code === undefined ? {} : { code: options.code }),
  }
}

/**
 * Builds a `Validator` from plain business rules, with no third-party library
 * involved. All rules are evaluated so the caller sees every problem at once,
 * not just the first.
 */
export function fromRules<TValue>(rules: readonly Rule<TValue>[]): Validator<TValue, TValue> {
  return {
    validate(input: TValue): ValidationResult<TValue> {
      const issues = rules.map((rule) => rule(input)).filter((found) => found !== null)
      return issues.length > 0 ? invalid(issues) : valid(input)
    },
  }
}

/** Renders issues into a single diagnostic line. For logs and error messages, not for users. */
export function describeIssues(issues: readonly ValidationIssue[]): string {
  return issues
    .map((found) => {
      const where = found.path.length > 0 ? found.path.join('.') : '(root)'
      return `${where}: ${found.message}`
    })
    .join('; ')
}
