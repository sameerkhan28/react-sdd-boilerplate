/**
 * `HttpClient` implemented over Axios (ADR-0017, superseding ADR-0005's native
 * `fetch` choice — Axios is now the approved HTTP transport).
 *
 * This is the only module allowed to import `axios`. Its whole job is to keep
 * transport concerns — URLs, headers, JSON, timeouts, cancellation, status
 * codes, interceptors — from reaching application code, and to convert every
 * possible failure into an `AppError`. The `HttpClient` contract in
 * `@/core/api` is unchanged from the fetch implementation: that is the point —
 * nothing outside this file needed to change to make the swap.
 */
import axios from 'axios'
import type { AxiosError, AxiosInstance, AxiosResponse } from 'axios'

import type { HttpClient, HttpMethod, HttpRequest, HttpResponse, QueryParams } from '@/core/api'
import type { AppErrorKind } from '@/core/errors'
import { AppError, toAppError, validationError } from '@/core/errors'
import type { Logger } from '@/core/logging'

export interface AxiosHttpClientOptions {
  /** Absolute base URL. A trailing slash is tolerated. */
  readonly baseUrl: string
  /** Applied when a request does not specify its own. */
  readonly defaultTimeoutMs: number
  readonly logger: Logger
  /** Sent with every request; per-request headers win, case-insensitively. */
  readonly defaultHeaders?: Readonly<Record<string, string>>
  /**
   * Injection point for tests: a fully constructed Axios instance (e.g. one
   * built with a fake `adapter`, per Axios's own testing guidance) instead of
   * one this factory creates.
   */
  readonly axiosInstance?: AxiosInstance
}

const METHODS_WITHOUT_BODY: ReadonlySet<HttpMethod> = new Set<HttpMethod>(['GET', 'DELETE'])

function statusToErrorKind(status: number): AppErrorKind {
  switch (status) {
    case 401:
      return 'unauthorized'
    case 403:
      return 'forbidden'
    case 404:
      return 'not_found'
    case 409:
    case 412:
      return 'conflict'
    case 429:
      return 'rate_limited'
    default:
      return status >= 500 ? 'server' : 'unknown'
  }
}

/**
 * Built by hand rather than via Axios's own `params` option: Axios's default
 * serializer encodes arrays in bracket notation (`tag[]=a&tag[]=b`), but our
 * contract promises repeated keys (`tag=a&tag=b`). Owning URL construction
 * keeps that promise independent of the transport's defaults.
 */
function buildUrl(baseUrl: string, path: string, query: QueryParams | undefined): string {
  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
  const relative = path.startsWith('/') ? path.slice(1) : path
  const url = new URL(relative, base)

  for (const [key, value] of Object.entries(query ?? {})) {
    const values = Array.isArray(value) ? value : [value]
    for (const item of values) {
      if (item !== null && item !== undefined) {
        url.searchParams.append(key, String(item))
      }
    }
  }

  return url.toString()
}

/** `AxiosHeaders` (both request and response) enumerate cleanly via `Object.entries`. */
function toHeaderRecord(headers: unknown): Readonly<Record<string, string>> {
  if (headers === null || typeof headers !== 'object') {
    return {}
  }
  const record: Record<string, string> = {}
  for (const [key, value] of Object.entries(headers)) {
    if (typeof value === 'string') {
      record[key] = value
    }
  }
  return record
}

/**
 * `tolerant` is used for error responses: a malformed body must not mask the
 * status that actually explains the failure. A 404 whose body is broken JSON
 * is still a 404, not a parse failure.
 */
function normalizeBody(response: AxiosResponse<unknown>, tolerant: boolean): unknown {
  const { data } = response
  // Axios represents "no body" (e.g. 204) as an empty string.
  if (data === '' || data === undefined) {
    return null
  }

  const contentType = String(response.headers['content-type'] ?? '')
  if (contentType.includes('json') && typeof data === 'string') {
    // Axios only auto-parses JSON when it recognises the content type up
    // front; a mislabelled or unusual response can still arrive as text.
    try {
      return JSON.parse(data)
    } catch (cause) {
      if (tolerant) {
        return data
      }
      throw new AppError('server', 'The response claimed to be JSON but could not be parsed.', {
        status: response.status,
        cause,
      })
    }
  }

  return data
}

/**
 * Classifies any thrown value into an `AppError`. Axios rejects on both
 * transport failures (no `.response`) and non-2xx statuses (`.response`
 * present, since we do not override `validateStatus`), so both paths funnel
 * through here. Its only caller wraps `instance.request()` alone, so `cause`
 * is always something Axios (or the platform beneath it) threw — never one of
 * our own `AppError`s already.
 */
function toHttpAppError(cause: unknown, path: string, timeoutMs: number): AppError {
  if (axios.isCancel(cause)) {
    return new AppError('canceled', `Request to ${path} was canceled.`, { cause })
  }

  if (axios.isAxiosError(cause)) {
    const axiosError = cause as AxiosError

    if (axiosError.code === 'ECONNABORTED' || axiosError.code === 'ETIMEDOUT') {
      return new AppError('timeout', `Request to ${path} timed out after ${timeoutMs}ms.`, {
        cause,
      })
    }

    // Any other AxiosError with no response is a transport failure: offline,
    // DNS, TLS, CORS, or a connection reset mid-body.
    return toAppError(cause, 'network')
  }

  return toAppError(cause, 'network')
}

export function createAxiosHttpClient(options: AxiosHttpClientOptions): HttpClient {
  const instance = options.axiosInstance ?? axios.create()

  // Applied to `instance.defaults` rather than only inside `axios.create()`
  // above, so these options take effect uniformly whether this factory built
  // the instance or a caller (a test) supplied one. Every status resolves to
  // a normal response; we classify 4xx/5xx ourselves via `statusToErrorKind`
  // rather than branching on a thrown AxiosError, which keeps one
  // success/failure decision point instead of two — and a caller-supplied
  // instance that forgot to disable status validation would otherwise
  // silently misclassify every HTTP error response as a network failure.
  instance.defaults.validateStatus = () => true
  instance.defaults.timeout = options.defaultTimeoutMs
  // `=`, not `??=`: Axios sets its own built-in Accept header on every
  // instance by default, so a nullish-coalescing assign here would never see
  // an empty slot to fill and would silently keep Axios's default instead.
  instance.defaults.headers.common['Accept'] = 'application/json'
  for (const [key, value] of Object.entries(options.defaultHeaders ?? {})) {
    instance.defaults.headers.common[key] = value
  }

  registerCorrelationIdInterceptor(instance)

  return {
    async request<TResponse>(request: HttpRequest<TResponse>): Promise<HttpResponse<TResponse>> {
      const url = buildUrl(options.baseUrl, request.path, request.query)
      const timeoutMs = request.timeoutMs ?? options.defaultTimeoutMs
      const sendsBody = !METHODS_WITHOUT_BODY.has(request.method) && request.body !== undefined

      // Serialised before the request is sent, and independently of Axios's
      // own default transform: a body that cannot be serialised is a caller
      // bug, not a transport failure, and must not be reported as a retryable
      // network error.
      let serializedBody: string | undefined
      if (sendsBody) {
        try {
          serializedBody = JSON.stringify(request.body)
        } catch (cause) {
          throw new AppError(
            'unknown',
            `Request body for ${request.path} could not be serialized.`,
            { cause, retryable: false },
          )
        }
      }

      const headers: Record<string, string> = { ...request.headers }
      if (sendsBody && !('content-type' in toLowercasedKeys(headers))) {
        headers['Content-Type'] = 'application/json'
      }

      let response: AxiosResponse
      try {
        response = await instance.request({
          url,
          method: request.method,
          headers,
          timeout: timeoutMs,
          ...(request.signal === undefined ? {} : { signal: request.signal }),
          // A pre-stringified string body passes through Axios's default
          // transform unchanged (it only transforms plain objects), so this
          // does not get JSON-encoded a second time.
          ...(serializedBody === undefined ? {} : { data: serializedBody }),
        })
      } catch (cause) {
        throw toHttpAppError(cause, request.path, timeoutMs)
      }

      const ok = response.status >= 200 && response.status < 300
      const data = normalizeBody(response, !ok)

      if (!ok) {
        const kind = statusToErrorKind(response.status)
        options.logger.warn('HTTP request failed', {
          method: request.method,
          path: request.path,
          status: response.status,
          kind,
        })
        throw new AppError(
          kind,
          `Request to ${request.path} failed with status ${response.status}.`,
          { status: response.status, cause: data },
        )
      }

      if (request.decode === undefined) {
        return {
          status: response.status,
          headers: toHeaderRecord(response.headers),
          data: data as TResponse,
        }
      }

      const decoded = request.decode.validate(data)
      if (!decoded.ok) {
        options.logger.error('Response did not match the expected shape', {
          method: request.method,
          path: request.path,
          status: response.status,
        })
        throw validationError(`Unexpected response shape from ${request.path}`, decoded.issues, {
          status: response.status,
        })
      }

      return {
        status: response.status,
        headers: toHeaderRecord(response.headers),
        data: decoded.value,
      }
    },
  }
}

function toLowercasedKeys(headers: Readonly<Record<string, string>>): Record<string, true> {
  const result: Record<string, true> = {}
  for (const key of Object.keys(headers)) {
    result[key.toLowerCase()] = true
  }
  return result
}

/**
 * Correlation ID: a small, composable request interceptor — one responsibility
 * per interceptor, per ADR-0017. This is also the documented extension point
 * for a future authentication interceptor (token injection, refresh); no such
 * behaviour is implemented here because no authentication specification
 * exists yet (docs/07-decisions/adr/0009-deferred-product-dependent-decisions.md,
 * item 5). Add it as a sibling `register*Interceptor(instance)` function
 * alongside this one when it is specified — do not extend this function.
 */
function registerCorrelationIdInterceptor(instance: AxiosInstance): void {
  instance.interceptors.request.use((config) => {
    config.headers.set('X-Request-Id', crypto.randomUUID())
    return config
  })
}
