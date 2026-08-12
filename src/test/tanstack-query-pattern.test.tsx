/**
 * Architecture-pattern test, not a product feature: proves the documented
 * TanStack Query integration actually works end to end — a presentation-layer
 * hook calling a framework-free "application" function as its queryFn/
 * mutationFn, with the result classified through the existing AppError model
 * — without any product entity, endpoint, or business rule attached to it.
 * See frontend-architecture.md §10 and ADR-0012.
 */
import { QueryClientProvider, useMutation, useQuery } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'

import { AppError } from '@/core/errors'

import { createTestQueryClient } from './query-client'

/**
 * Stands in for a feature's `application/` layer: a plain async function
 * that takes a port as a parameter and throws `AppError` on failure — no
 * React, no TanStack import. This is what a real queryFn/mutationFn wraps.
 */
async function loadProbe(fetchProbe: () => Promise<{ id: number }>): Promise<{ id: number }> {
  return fetchProbe()
}

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={createTestQueryClient()}>{children}</QueryClientProvider>
}

describe('TanStack Query integration pattern', () => {
  it('exposes a successful application-layer result as query data', async () => {
    const { result } = renderHook(
      () =>
        useQuery({
          queryKey: ['probe', 1],
          queryFn: () => loadProbe(() => Promise.resolve({ id: 1 })),
        }),
      { wrapper },
    )

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
    })
    expect(result.current.data).toEqual({ id: 1 })
  })

  it('surfaces an application-layer AppError as the query error, unmodified', async () => {
    const failure = new AppError('not_found', 'no such probe')
    const { result } = renderHook(
      () =>
        useQuery({
          queryKey: ['probe', 'missing'],
          queryFn: () => loadProbe(() => Promise.reject(failure)),
          retry: false,
        }),
      { wrapper },
    )

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
    })
    // The same AppError instance — no second normalisation layer was needed,
    // because the HTTP adapter already converts failures before TanStack
    // Query ever sees them (this is the reasoning documented in ADR-0012).
    expect(result.current.error).toBe(failure)
  })

  it('runs a mutation through the same pattern and reports success', async () => {
    const { result } = renderHook(
      () =>
        useMutation({
          mutationFn: (input: { id: number }) => loadProbe(() => Promise.resolve(input)),
        }),
      { wrapper },
    )

    result.current.mutate({ id: 42 })

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
    })
    expect(result.current.data).toEqual({ id: 42 })
  })

  it('does not retry a mutation failure by default', async () => {
    let calls = 0
    const { result } = renderHook(
      () =>
        useMutation({
          mutationFn: () =>
            loadProbe(() => {
              calls += 1
              return Promise.reject(new AppError('server', 'boom'))
            }),
        }),
      { wrapper },
    )

    result.current.mutate()

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
    })
    expect(calls).toBe(1)
  })

  it('keeps two clients server-state isolated even for the same query key', async () => {
    const clientA = createTestQueryClient()
    const clientB = createTestQueryClient()

    function WrapperA({ children }: { children: ReactNode }) {
      return <QueryClientProvider client={clientA}>{children}</QueryClientProvider>
    }
    function WrapperB({ children }: { children: ReactNode }) {
      return <QueryClientProvider client={clientB}>{children}</QueryClientProvider>
    }

    const first = renderHook(
      () => useQuery({ queryKey: ['shared-key'], queryFn: () => Promise.resolve('from-a') }),
      { wrapper: WrapperA },
    )
    await waitFor(() => {
      expect(first.result.current.isSuccess).toBe(true)
    })

    const second = renderHook(
      () => useQuery({ queryKey: ['shared-key'], queryFn: () => Promise.resolve('from-b') }),
      { wrapper: WrapperB },
    )
    await waitFor(() => {
      expect(second.result.current.isSuccess).toBe(true)
    })

    expect(clientA.getQueryData(['shared-key'])).toBe('from-a')
    expect(clientB.getQueryData(['shared-key'])).toBe('from-b')
  })
})
