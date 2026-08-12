/// <reference types="node" />
import http from 'node:http'

import axios from 'axios'
import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { describe, expect, it, vi } from 'vitest'
import type { Mock } from 'vitest'

import { createAxiosHttpClient } from '@/core/api/adapters'
import { isAppError } from '@/core/errors'
import { createNoopLogger } from '@/core/logging/adapters'
import type { Validator } from '@/core/validation'
import { invalid, valid } from '@/core/validation'

/**
 * Contract tests for the HTTP adapter.
 *
 * They describe what *any* implementation of `HttpClient` must do — most
 * importantly, that no transport-level failure escapes as anything other than
 * an `AppError`. A replacement transport must pass this file unchanged
 * (ADR-0005, superseded by ADR-0017 for the choice of Axios itself).
 *
 * Two fixture strategies are used, deliberately:
 *  - A custom Axios `adapter` function (first-class, documented Axios API —
 *    no mocking library needed) for request construction, response handling,
 *    status mapping and decoding: precise, fast, no real I/O.
 *  - A real local `http` server for timeout/cancellation/network-failure
 *    tests: Axios's timeout and abort handling live inside its real
 *    transport (the Node `http` adapter), not in a custom adapter, so a fake
 *    adapter cannot faithfully reproduce them — this was confirmed by
 *    inspecting Axios's own source during implementation. See ADR-0017 for
 *    the one confirmed behavioural difference from the previous fetch
 *    adapter this uncovered.
 */

type FakeAdapter = Mock<
  (config: InternalAxiosRequestConfig) => Promise<AxiosResponse<string, unknown>>
>

function fakeAdapter(
  handler: (config: InternalAxiosRequestConfig) => {
    data: string
    status?: number
    headers?: Record<string, string>
  },
): FakeAdapter {
  return vi.fn((config: InternalAxiosRequestConfig) => {
    const result = handler(config)
    return Promise.resolve({
      data: result.data,
      status: result.status ?? 200,
      statusText: 'OK',
      headers: result.headers ?? { 'content-type': 'application/json' },
      config,
    })
  })
}

function jsonAdapter(body: unknown, options: { status?: number } = {}): FakeAdapter {
  return fakeAdapter(() => ({
    data: JSON.stringify(body),
    ...(options.status === undefined ? {} : { status: options.status }),
  }))
}

function createClient(adapter: AxiosAdapter, baseUrl = 'https://api.test/v1') {
  return createAxiosHttpClient({
    baseUrl,
    defaultTimeoutMs: 1_000,
    logger: createNoopLogger(),
    axiosInstance: axios.create({ adapter }),
  })
}

describe('createAxiosHttpClient', () => {
  describe('request construction', () => {
    it('joins the base URL with the request path', async () => {
      const adapter = jsonAdapter({ ok: true })

      await createClient(adapter).request({ method: 'GET', path: '/things' })

      expect(adapter.mock.calls[0]?.[0].url).toBe('https://api.test/v1/things')
    })

    it('tolerates a trailing slash on the base URL and a missing leading slash', async () => {
      const adapter = jsonAdapter({})

      await createClient(adapter, 'https://api.test/v1/').request({
        method: 'GET',
        path: 'things',
      })

      expect(adapter.mock.calls[0]?.[0].url).toBe('https://api.test/v1/things')
    })

    it('serialises query parameters, omitting null and undefined, without bracket notation', async () => {
      const adapter = jsonAdapter({})

      await createClient(adapter).request({
        method: 'GET',
        path: '/things',
        query: { page: 2, active: true, missing: null, absent: undefined, tag: ['a', 'b'] },
      })

      const requestedUrl = adapter.mock.calls[0]?.[0].url
      expect(typeof requestedUrl).toBe('string')
      const url = new URL(requestedUrl as string)

      expect(url.searchParams.get('page')).toBe('2')
      expect(url.searchParams.get('active')).toBe('true')
      expect(url.searchParams.has('missing')).toBe(false)
      expect(url.searchParams.has('absent')).toBe(false)
      // Axios's own `params` option would have produced tag[]=a&tag[]=b; the
      // contract promises repeated keys instead, so the URL is built by hand.
      expect(url.searchParams.getAll('tag')).toEqual(['a', 'b'])
    })

    it('sends a JSON body for methods that carry one', async () => {
      const adapter = jsonAdapter({})

      await createClient(adapter).request({
        method: 'POST',
        path: '/things',
        body: { name: 'thing' },
      })

      const config = adapter.mock.calls[0]?.[0]
      expect(config?.data).toBe('{"name":"thing"}')
      expect(config?.headers?.get('content-type')).toBe('application/json')
    })

    it('does not send a body for GET', async () => {
      const adapter = jsonAdapter({})

      await createClient(adapter).request({ method: 'GET', path: '/things' })

      expect(adapter.mock.calls[0]?.[0].data).toBeUndefined()
    })

    it('lets per-request headers override the defaults', async () => {
      const adapter = jsonAdapter({})

      const client = createAxiosHttpClient({
        baseUrl: 'https://api.test',
        defaultTimeoutMs: 1_000,
        logger: createNoopLogger(),
        defaultHeaders: { 'X-Client': 'default', 'X-Keep': 'yes' },
        axiosInstance: axios.create({ adapter }),
      })
      await client.request({ method: 'GET', path: '/x', headers: { 'X-Client': 'override' } })

      const config = adapter.mock.calls[0]?.[0]
      expect(config?.headers?.get('x-client')).toBe('override')
      expect(config?.headers?.get('x-keep')).toBe('yes')
    })

    it('does not end up with a duplicate Content-Type when the caller supplies a lowercase one', async () => {
      const adapter = jsonAdapter({})

      await createClient(adapter).request({
        method: 'POST',
        path: '/things',
        body: 'raw',
        headers: { 'content-type': 'text/plain' },
      })

      const config = adapter.mock.calls[0]?.[0]
      expect(config?.headers?.get('content-type')).toBe('text/plain')
    })

    it('overrides a default header regardless of the casing each side used', async () => {
      const adapter = jsonAdapter({})

      const client = createAxiosHttpClient({
        baseUrl: 'https://api.test',
        defaultTimeoutMs: 1_000,
        logger: createNoopLogger(),
        defaultHeaders: { 'X-Trace': 'default' },
        axiosInstance: axios.create({ adapter }),
      })
      await client.request({ method: 'GET', path: '/x', headers: { 'x-trace': 'override' } })

      expect(adapter.mock.calls[0]?.[0].headers?.get('x-trace')).toBe('override')
    })

    it('always sends Accept: application/json by default', async () => {
      const adapter = jsonAdapter({})

      await createClient(adapter).request({ method: 'GET', path: '/things' })

      expect(adapter.mock.calls[0]?.[0].headers?.get('accept')).toBe('application/json')
    })
  })

  describe('responses', () => {
    it('returns status, headers and decoded body', async () => {
      const adapter = jsonAdapter({ id: 1 }, { status: 201 })

      const response = await createClient(adapter).request({ method: 'POST', path: '/things' })

      expect(response.status).toBe(201)
      expect(response.data).toEqual({ id: 1 })
      expect(response.headers['content-type']).toContain('application/json')
    })

    it('returns null for an empty body', async () => {
      const adapter = fakeAdapter(() => ({ data: '', status: 204, headers: {} }))

      const response = await createClient(adapter).request({
        method: 'DELETE',
        path: '/things/1',
      })

      expect(response.data).toBeNull()
    })

    it('returns text unchanged when the response is not JSON', async () => {
      const adapter = fakeAdapter(() => ({
        data: 'plain',
        headers: { 'content-type': 'text/plain' },
      }))

      const response = await createClient(adapter).request({ method: 'GET', path: '/text' })

      expect(response.data).toBe('plain')
    })

    it('raises a server error when the body claims JSON but is malformed', async () => {
      // Axios's own transform silently returns the raw string when its JSON
      // parse fails; that string is what reaches the adapter's own retry.
      const adapter = fakeAdapter(() => ({ data: '{not json' }))

      await expect(
        createClient(adapter).request({ method: 'GET', path: '/broken' }),
      ).rejects.toMatchObject({ kind: 'server' })
    })
  })

  describe('status mapping', () => {
    const cases: readonly [number, string][] = [
      [401, 'unauthorized'],
      [403, 'forbidden'],
      [404, 'not_found'],
      [409, 'conflict'],
      [412, 'conflict'],
      [429, 'rate_limited'],
      [500, 'server'],
      [503, 'server'],
      [418, 'unknown'],
    ]

    it.each(cases)('maps HTTP %i to the %s error kind', async (status, kind) => {
      const adapter = jsonAdapter({ detail: 'nope' }, { status })

      await expect(
        createClient(adapter).request({ method: 'GET', path: '/things' }),
      ).rejects.toMatchObject({ kind, status })
    })

    it('still reports the status when the error body is malformed JSON', async () => {
      const adapter = fakeAdapter(() => ({ data: '<html>gateway error</html>', status: 404 }))

      await expect(
        createClient(adapter).request({ method: 'GET', path: '/things' }),
      ).rejects.toMatchObject({ kind: 'not_found', status: 404 })
    })

    it('keeps the error body as the cause for diagnostics', async () => {
      const adapter = jsonAdapter({ detail: 'nope' }, { status: 400 })

      await expect(
        createClient(adapter).request({ method: 'GET', path: '/things' }),
      ).rejects.toMatchObject({ cause: { detail: 'nope' } })
    })

    it('forces status validation even when a caller-supplied Axios instance did not disable it', async () => {
      // Guards the fix for a real defect found during implementation: without
      // forcing `validateStatus` onto whatever instance is used, a
      // caller-supplied instance would reject on 4xx/5xx before this
      // adapter's own status→kind mapping ever ran.
      const adapter = jsonAdapter({ detail: 'nope' }, { status: 404 })
      const instance = axios.create({ adapter }) // validateStatus left at its own default

      const client = createAxiosHttpClient({
        baseUrl: 'https://api.test',
        defaultTimeoutMs: 1_000,
        logger: createNoopLogger(),
        axiosInstance: instance,
      })

      await expect(client.request({ method: 'GET', path: '/things' })).rejects.toMatchObject({
        kind: 'not_found',
        status: 404,
      })
    })
  })

  describe('request body serialization', () => {
    it('rejects an unserializable body as a caller error, not a retryable network failure', async () => {
      const adapter = jsonAdapter({})
      const circular: Record<string, unknown> = {}
      circular['self'] = circular

      const error = await createClient(adapter)
        .request({ method: 'POST', path: '/things', body: circular })
        .catch((thrown: unknown) => thrown)

      expect(isAppError(error)).toBe(true)
      expect(error).toMatchObject({ retryable: false })
      expect(isAppError(error) && error.kind).not.toBe('network')
      expect(adapter).not.toHaveBeenCalled()
    })
  })

  describe('response decoding', () => {
    const decode: Validator<{ id: number }> = {
      validate: (input) =>
        typeof input === 'object' && input !== null && 'id' in input
          ? valid(input as { id: number })
          : invalid([{ path: ['id'], message: 'is required' }]),
    }

    it('returns the decoded value when the response matches', async () => {
      const adapter = jsonAdapter({ id: 7 })

      const response = await createClient(adapter).request({
        method: 'GET',
        path: '/things/7',
        decode,
      })

      expect(response.data.id).toBe(7)
    })

    it('raises a validation error, with issues, when the response does not match', async () => {
      const adapter = jsonAdapter({ wrong: true })

      const error = await createClient(adapter)
        .request({ method: 'GET', path: '/things/7', decode })
        .catch((thrown: unknown) => thrown)

      expect(error).toMatchObject({ kind: 'validation' })
      expect(isAppError(error) && error.issues[0]?.message).toBe('is required')
    })
  })

  describe('cancellation', () => {
    it('does not invoke the transport at all when the signal is already aborted', async () => {
      const adapter = jsonAdapter({})
      const controller = new AbortController()
      controller.abort()

      await expect(
        createClient(adapter).request({ method: 'GET', path: '/x', signal: controller.signal }),
      ).rejects.toMatchObject({ kind: 'canceled' })
      expect(adapter).not.toHaveBeenCalled()
    })
  })

  describe('failures Axios itself does not classify', () => {
    it('still reports a retryable network failure when the rejection is not an AxiosError', async () => {
      // Defensive path: `axios.isAxiosError`/`isCancel` are reliable for
      // anything Axios itself throws, but nothing prevents a misbehaving
      // custom adapter — or a future Axios internals change — from rejecting
      // with a plain error instead.
      const adapter = vi.fn(() => Promise.reject(new TypeError('adapter misbehaved')))
      const instance = axios.create({ adapter })

      const client = createAxiosHttpClient({
        baseUrl: 'https://api.test',
        defaultTimeoutMs: 1_000,
        logger: createNoopLogger(),
        axiosInstance: instance,
      })

      await expect(client.request({ method: 'GET', path: '/x' })).rejects.toMatchObject({
        kind: 'network',
        retryable: true,
      })
    })
  })

  /**
   * Real transport tests. Axios's timeout and cancellation handling live
   * inside its Node `http` adapter, not in any code this adapter owns — a
   * fake adapter would only prove that fake correct, not Axios's real
   * behaviour. This spins up a throwaway local server instead (Node's
   * built-in `http`, no new dependency) exactly as was done to verify these
   * behaviours empirically during implementation.
   */
  /**
   * Forces Axios's real Node `http` adapter. Under Vitest's jsdom test
   * environment, `window`/`XMLHttpRequest` are defined, so Axios's own
   * environment detection otherwise picks its `xhr` adapter instead — and
   * jsdom's XHR shim does not correctly drive real socket timeouts, which
   * made these tests hang rather than fail (discovered empirically while
   * writing them). Production code never does this: it lets Axios pick the
   * adapter appropriate to wherever it actually runs.
   */
  function createNodeTransportInstance() {
    return axios.create({ adapter: 'http' })
  }

  describe('against a real transport', () => {
    function withServer(
      handler: (req: http.IncomingMessage, res: http.ServerResponse) => void,
    ): Promise<{ baseUrl: string; close: () => Promise<void> }> {
      const server = http.createServer(handler)
      return new Promise((resolve) => {
        server.listen(0, () => {
          const address = server.address()
          const port = typeof address === 'object' && address !== null ? address.port : 0
          resolve({
            baseUrl: `http://127.0.0.1:${port}`,
            close: () =>
              new Promise((done) => {
                server.close(() => done())
              }),
          })
        })
      })
    }

    it('reports a timeout when no response arrives in time', async () => {
      const { baseUrl, close } = await withServer(() => {
        // Never responds.
      })
      try {
        const client = createAxiosHttpClient({
          baseUrl,
          defaultTimeoutMs: 100,
          logger: createNoopLogger(),
          axiosInstance: createNodeTransportInstance(),
        })

        await expect(client.request({ method: 'GET', path: '/slow' })).rejects.toMatchObject({
          kind: 'timeout',
          retryable: true,
        })
      } finally {
        await close()
      }
    })

    it('reports cancellation, not timeout, when the caller aborts mid-request', async () => {
      const { baseUrl, close } = await withServer(() => {
        // Never responds — the assertion is on cancellation, not the server.
      })
      try {
        const client = createAxiosHttpClient({
          baseUrl,
          defaultTimeoutMs: 5_000,
          logger: createNoopLogger(),
          axiosInstance: createNodeTransportInstance(),
        })
        const controller = new AbortController()
        setTimeout(() => {
          controller.abort()
        }, 20)

        await expect(
          client.request({ method: 'GET', path: '/slow', signal: controller.signal }),
        ).rejects.toMatchObject({ kind: 'canceled', retryable: false })
      } finally {
        await close()
      }
    })

    it('converts a connection failure into a retryable network AppError', async () => {
      // Port 1 is a reserved port nothing will ever be listening on.
      const client = createAxiosHttpClient({
        baseUrl: 'http://127.0.0.1:1',
        defaultTimeoutMs: 2_000,
        logger: createNoopLogger(),
        axiosInstance: createNodeTransportInstance(),
      })

      const error = await client
        .request({ method: 'GET', path: '/x' })
        .catch((thrown: unknown) => thrown)

      expect(isAppError(error)).toBe(true)
      expect(error).toMatchObject({ kind: 'network', retryable: true })
    })

    it('eventually rejects, as a retryable failure, when a response stalls mid-body', async () => {
      // Headers arrive immediately; the body never completes. Axios's Node
      // transport reports this through a different error code than a
      // no-response timeout (confirmed by reading its source during
      // implementation — see ADR-0017), which this adapter classifies as a
      // generic network failure rather than `timeout`. The property that
      // matters — retryable, and never left hanging — is what this asserts.
      const { baseUrl, close } = await withServer((_req, res) => {
        res.writeHead(200, { 'content-type': 'application/json' })
        res.write('{"partial":')
        // Body is never completed.
      })
      try {
        const client = createAxiosHttpClient({
          baseUrl,
          defaultTimeoutMs: 150,
          logger: createNoopLogger(),
          axiosInstance: createNodeTransportInstance(),
        })

        const error = await client
          .request({ method: 'GET', path: '/stalls' })
          .catch((thrown: unknown) => thrown)

        expect(isAppError(error)).toBe(true)
        expect(error).toMatchObject({ retryable: true })
      } finally {
        await close()
      }
    })
  })
})
