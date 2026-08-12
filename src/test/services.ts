/**
 * Fake service container for tests.
 *
 * Hand-written fakes, not mocks: they implement the real ports, so TypeScript
 * keeps them honest as the contracts evolve (testing-strategy.md §3).
 */
import type { HttpClient, HttpRequest, HttpResponse } from '@/core/api'
import type { AppConfig } from '@/core/configuration'
import { AppError } from '@/core/errors'
import { createNoopLogger } from '@/core/logging/adapters'
import type { AppServices } from '@/core/services'
import { createMemoryStorage } from '@/core/storage/adapters'

export const testConfig: AppConfig = Object.freeze({
  environment: 'test',
  api: Object.freeze({ baseUrl: 'https://api.test', timeoutMs: 1_000 }),
  logging: Object.freeze({ level: 'silent' as const }),
})

/**
 * An `HttpClient` that records requests and returns queued responses.
 * Fails loudly on an unexpected call: a silent default would hide real defects.
 */
export interface StubHttpClient extends HttpClient {
  readonly requests: readonly HttpRequest<unknown>[]
  respondWith(response: Partial<HttpResponse<unknown>>): void
  failWith(error: AppError): void
}

export function createStubHttpClient(): StubHttpClient {
  const requests: HttpRequest<unknown>[] = []
  const queue: (HttpResponse<unknown> | AppError)[] = []

  return {
    requests,
    respondWith(response) {
      queue.push({ status: 200, headers: {}, data: null, ...response })
    },
    failWith(error) {
      queue.push(error)
    },
    request<TResponse>(request: HttpRequest<TResponse>): Promise<HttpResponse<TResponse>> {
      requests.push(request)
      const next = queue.shift()

      if (next === undefined) {
        return Promise.reject(
          new AppError(
            'unknown',
            `StubHttpClient received an unexpected ${request.method} ${request.path}. ` +
              'Queue a response with respondWith() or failWith().',
          ),
        )
      }

      if (next instanceof AppError) {
        return Promise.reject(next)
      }

      return Promise.resolve(next as HttpResponse<TResponse>)
    },
  }
}

/**
 * A container of fakes. A test that needs to control HTTP creates its own
 * `createStubHttpClient()` and passes it in, keeping its reference — that is
 * clearer than reaching back through the container, and it avoids a return type
 * that claims more than it can guarantee.
 */
export function createTestServices(overrides: Partial<AppServices> = {}): AppServices {
  return {
    config: testConfig,
    logger: createNoopLogger(),
    storage: createMemoryStorage(),
    http: createStubHttpClient(),
    ...overrides,
  }
}
