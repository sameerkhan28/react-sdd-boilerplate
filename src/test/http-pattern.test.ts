/**
 * Architecture-pattern test, not a product feature: proves the documented
 * request flow — presentation/application code depends only on the
 * `HttpClient` contract, never on Axios — actually holds. Exercises GET and
 * POST, query params, headers, a typed/decoded response, `AppError`
 * classification, and `retryable`, all through the port. See
 * frontend-architecture.md §7 and ADR-0017.
 *
 * Cancellation and timeout are transport behaviour, not application-layer
 * behaviour: they are proven against the real Axios adapter (including a
 * real Node `http` server) in `src/core/api/adapters/axios-http-client.test.ts`.
 * This file only proves that `signal`/`timeoutMs` are part of the declarative
 * request and reach whatever `HttpClient` is injected — which is the point of
 * the contract existing at all.
 *
 * The future authentication extension point (ADR-0017) is a request
 * *interceptor* registered inside the Axios adapter
 * (`registerCorrelationIdInterceptor` in `axios-http-client.ts` is the
 * existing example). Nothing below would change if one were added: `HttpRequest`
 * has no auth-specific field, and the fake `HttpClient` used here proves the
 * application layer never needed one.
 */
import { describe, expect, it } from 'vitest'

import type { HttpClient } from '@/core/api'
import { AppError } from '@/core/errors'
import type { Validator } from '@/core/validation'
import { invalid, valid } from '@/core/validation'

import { createStubHttpClient } from './services'

/** The declared, application-facing shape — never a vendor/transport type. */
interface Probe {
  readonly id: string
  readonly note: string
}

/**
 * A hand-written `Validator`, not Zod: `HttpRequest.decode` accepts any
 * implementation of the contract, and this demo's job is the HTTP boundary,
 * not the validation library. `src/test/validation-pattern.test.ts` is where
 * the Zod adapter itself is demonstrated.
 */
const probeValidator: Validator<Probe> = {
  validate(input) {
    if (
      typeof input === 'object' &&
      input !== null &&
      'id' in input &&
      'note' in input &&
      typeof input.id === 'string' &&
      typeof input.note === 'string'
    ) {
      return valid({ id: input.id, note: input.note })
    }
    return invalid([{ path: [], message: 'expected an object with id and note strings' }])
  },
}

/**
 * Stands in for a feature's `application/` layer: takes the port as a
 * parameter, describes intent declaratively, and returns the decoded,
 * declared type. No Axios import, no transport-library type anywhere.
 */
async function loadProbe(
  http: HttpClient,
  id: string,
  options: { signal?: AbortSignal; timeoutMs?: number } = {},
) {
  const response = await http.request<Probe>({
    method: 'GET',
    path: `/probes/${id}`,
    query: { verbose: true, tag: ['a', 'b'] },
    decode: probeValidator,
    ...(options.signal === undefined ? {} : { signal: options.signal }),
    ...(options.timeoutMs === undefined ? {} : { timeoutMs: options.timeoutMs }),
  })
  return response.data
}

/** A mutation counterpart: request body + a custom header. */
async function createProbe(http: HttpClient, note: string) {
  const response = await http.request<Probe>({
    method: 'POST',
    path: '/probes',
    body: { note },
    headers: { 'X-Probe-Source': 'pattern-test' },
    decode: probeValidator,
  })
  return response.data
}

describe('HttpClient contract: the application layer never sees a transport type', () => {
  it('issues a GET with query params and decodes a typed response', async () => {
    const http = createStubHttpClient()
    http.respondWith({ data: { id: '1', note: 'from stub' } })

    const probe = await loadProbe(http, '1')

    expect(probe).toEqual({ id: '1', note: 'from stub' })
    expect(http.requests[0]).toMatchObject({
      method: 'GET',
      path: '/probes/1',
      query: { verbose: true, tag: ['a', 'b'] },
    })
  })

  it('issues a POST with a body and a request header', async () => {
    const http = createStubHttpClient()
    http.respondWith({ data: { id: '2', note: 'created' } })

    const probe = await createProbe(http, 'created')

    expect(probe).toEqual({ id: '2', note: 'created' })
    expect(http.requests[0]).toMatchObject({
      method: 'POST',
      body: { note: 'created' },
      headers: { 'X-Probe-Source': 'pattern-test' },
    })
  })

  it('declares a response validator as part of the request, for whichever adapter receives it', async () => {
    // Decoding itself is an *adapter* responsibility (the real Axios adapter
    // calls `request.decode.validate(data)` — see `axios-http-client.ts` and
    // its "did not match the expected shape" test). A fake `HttpClient` is
    // free to hand back whatever `respondWith` was told to return, already
    // shaped as `TResponse` — so this proves only that `decode` is part of
    // the declarative request this application function sends, not that any
    // particular port enforces it.
    const http = createStubHttpClient()
    http.respondWith({ data: { id: '3', note: 'from stub' } })

    await loadProbe(http, '3')

    expect(http.requests[0]?.decode).toBe(probeValidator)
  })

  it('surfaces a transport failure as a classified, retryable AppError', async () => {
    const http = createStubHttpClient()
    http.failWith(new AppError('server', 'upstream is down'))

    const failure: unknown = await loadProbe(http, '4').catch((error: unknown) => error)

    expect(failure).toBeInstanceOf(AppError)
    expect((failure as AppError).kind).toBe('server')
    expect((failure as AppError).retryable).toBe(true)
  })

  it('surfaces a non-retryable AppError unchanged — the caller branches on `kind`, not a status code', async () => {
    const http = createStubHttpClient()
    http.failWith(new AppError('not_found', 'no such probe'))

    const failure: unknown = await loadProbe(http, 'missing').catch((error: unknown) => error)

    expect((failure as AppError).kind).toBe('not_found')
    expect((failure as AppError).retryable).toBe(false)
  })

  it('forwards cancellation and a per-request timeout as part of the declarative request', async () => {
    const http = createStubHttpClient()
    http.respondWith({ data: { id: '5', note: 'irrelevant' } })
    const controller = new AbortController()

    await loadProbe(http, '5', { signal: controller.signal, timeoutMs: 2_000 })

    // The port received exactly what the caller declared — no adapter-specific
    // cancellation or timeout API leaked into this call site.
    expect(http.requests[0]?.signal).toBe(controller.signal)
    expect(http.requests[0]?.timeoutMs).toBe(2_000)
  })
})
