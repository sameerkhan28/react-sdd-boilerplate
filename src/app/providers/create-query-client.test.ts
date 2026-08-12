import { describe, expect, it, vi } from 'vitest'

import { createQueryClient } from '@/app/providers'
import { AppError } from '@/core/errors'
import { createNoopLogger } from '@/core/logging/adapters'

describe('createQueryClient', () => {
  it('returns an independent client on every call — no shared server-state cache', () => {
    const a = createQueryClient(createNoopLogger())
    const b = createQueryClient(createNoopLogger())

    a.setQueryData(['probe'], 'from-a')

    expect(b.getQueryData(['probe'])).toBeUndefined()
  })

  describe('retry policy', () => {
    function retryFn(client: ReturnType<typeof createQueryClient>) {
      const retry = client.getDefaultOptions().queries?.retry
      if (typeof retry !== 'function') {
        throw new Error('expected the default query retry option to be a function')
      }
      return retry as (failureCount: number, error: unknown) => boolean
    }

    it('retries an AppError the error model marked retryable', () => {
      const retry = retryFn(createQueryClient(createNoopLogger()))

      expect(retry(0, new AppError('network', 'offline'))).toBe(true)
    })

    it('does not retry an AppError the error model marked non-retryable', () => {
      const retry = retryFn(createQueryClient(createNoopLogger()))

      expect(retry(0, new AppError('not_found', 'gone'))).toBe(false)
    })

    it('stops retrying a retryable error after the configured cap', () => {
      const retry = retryFn(createQueryClient(createNoopLogger()))
      const error = new AppError('server', 'boom')

      expect(retry(0, error)).toBe(true)
      expect(retry(1, error)).toBe(true)
      expect(retry(2, error)).toBe(false)
    })

    it('never retries a thrown value that is not an AppError', () => {
      // Every failure reaching the query cache should already be an AppError
      // (the HTTP adapter guarantees this) — a raw error here signals a
      // programming mistake, which retrying would only hide.
      const retry = retryFn(createQueryClient(createNoopLogger()))

      expect(retry(0, new TypeError('unexpected'))).toBe(false)
    })

    it('leaves mutation retries at the library default (no automatic retry)', () => {
      const client = createQueryClient(createNoopLogger())

      expect(client.getDefaultOptions().mutations?.retry).toBeUndefined()
    })
  })

  describe('error reporting', () => {
    it('logs a query failure with the AppError kind, through the injected logger', () => {
      const warn = vi.fn()
      const client = createQueryClient({
        ...createNoopLogger(),
        child: () => ({ ...createNoopLogger(), warn }),
      })

      client.getQueryCache().config.onError?.(
        new AppError('server', 'boom'),
        // @ts-expect-error -- minimal fixture; only `queryKey` is read.
        { queryKey: ['things', 1] },
      )

      expect(warn).toHaveBeenCalledTimes(1)
      const [message, context] = warn.mock.calls[0] as [string, Record<string, unknown>]
      expect(message).toMatch(/query failed/i)
      expect(context).toMatchObject({ kind: 'server' })
      expect(context['queryKey']).toContain('things')
    })

    it('reports an unclassifiable failure as kind "unknown" rather than throwing', () => {
      const warn = vi.fn()
      const client = createQueryClient({
        ...createNoopLogger(),
        child: () => ({ ...createNoopLogger(), warn }),
      })

      expect(() => {
        client.getQueryCache().config.onError?.(
          new Error('boom'),
          // @ts-expect-error -- minimal fixture; only `queryKey` is read.
          { queryKey: ['things'] },
        )
      }).not.toThrow()
      expect(warn).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ kind: 'unknown' }),
      )
    })
  })
})
