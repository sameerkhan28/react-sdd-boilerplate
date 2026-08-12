/**
 * The HTTP boundary.
 *
 * A request is a plain description of intent. No transport-library type appears
 * in this contract, so application code that depends on it is unaffected when
 * the transport changes (ADR-0005).
 *
 * Backend endpoints, payloads and error codes are TBD — this contract describes
 * *how* the frontend talks to a backend, not *what* it says.
 */
import type { Validator } from '@/core/validation'

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export type QueryValue = string | number | boolean | null | undefined

export type QueryParams = Readonly<Record<string, QueryValue | readonly QueryValue[]>>

export interface HttpRequest<TResponse = unknown> {
  readonly method: HttpMethod
  /** Path relative to the configured base URL, e.g. `/things/42`. */
  readonly path: string
  /** `null`/`undefined` values are omitted; arrays become repeated keys. */
  readonly query?: QueryParams
  /** Serialised as JSON when present. */
  readonly body?: unknown
  readonly headers?: Readonly<Record<string, string>>
  /** Caller-owned cancellation. Composed with the request timeout. */
  readonly signal?: AbortSignal
  /** Overrides the client's default timeout for this request. */
  readonly timeoutMs?: number
  /**
   * Validates the decoded response body. Supplying one is strongly recommended:
   * a backend response is untrusted input. Without it, `data` is `unknown` as
   * far as the type system is concerned and the caller has asserted its shape.
   */
  readonly decode?: Validator<TResponse>
}

export interface HttpResponse<TData> {
  readonly status: number
  readonly headers: Readonly<Record<string, string>>
  readonly data: TData
}

/**
 * Implementations must convert every failure — transport, HTTP status, decode —
 * into an `AppError` before it escapes. Callers never see a vendor error.
 */
export interface HttpClient {
  request<TResponse>(request: HttpRequest<TResponse>): Promise<HttpResponse<TResponse>>
}
