/**
 * Architecture-pattern test, not a product feature: proves the documented
 * error lifecycle end to end — transport failure → `AppError` → TanStack
 * Query → presentation decision — through one small component, and shows
 * that presentation branches on `AppError.kind`/`retryable`, never on a
 * status code or a vendor error shape. See frontend-architecture.md §8.
 *
 * This composes two patterns already proven separately
 * (`http-pattern.test.ts`, `tanstack-query-pattern.test.tsx`) rather than
 * re-testing either mechanism; its job is the seam between them.
 */
import { QueryClientProvider, useQuery } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'

import type { HttpClient } from '@/core/api'
import { AppError, isAppError } from '@/core/errors'

import { createTestQueryClient } from './query-client'
import { createStubHttpClient } from './services'

interface Probe {
  readonly note: string
}

/** Stands in for `application/`: no TanStack Query, no React, import here. */
async function loadProbe(http: HttpClient, id: string): Promise<Probe> {
  const response = await http.request<Probe>({ method: 'GET', path: `/probes/${id}` })
  return response.data
}

/**
 * Stands in for a `presentation/` query hook: TanStack Query is confined to
 * this layer, calling the application function as its `queryFn`.
 */
function useProbe(http: HttpClient, id: string) {
  return useQuery({ queryKey: ['probe', id], queryFn: () => loadProbe(http, id) })
}

/**
 * The presentation decision this whole lifecycle exists to enable: `kind`
 * decides the message, `retryable` decides whether a retry affordance makes
 * sense. Neither is guessed from `error.message` or a status code — compare
 * `RootErrorFallback`, which makes the same kind of decision for the
 * top-level fallback.
 */
function ProbeView({ http, id }: { http: HttpClient; id: string }) {
  const { data, error, isPending, isError, refetch } = useProbe(http, id)

  if (isPending) {
    return <p>Loading…</p>
  }

  if (isError) {
    const appError = isAppError(error) ? error : new AppError('unknown', 'unexpected')
    return (
      <div role="alert">
        <p>Something went wrong.</p>
        <code>{appError.kind}</code>
        {appError.retryable && (
          <button type="button" onClick={() => void refetch()}>
            Retry
          </button>
        )}
      </div>
    )
  }

  return <p>{data.note}</p>
}

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={createTestQueryClient()}>{children}</QueryClientProvider>
}

describe('the AppError lifecycle from transport to presentation', () => {
  it('renders loading, then the successful result', async () => {
    const http = createStubHttpClient()
    http.respondWith({ data: { note: 'hydrated' } })

    render(<ProbeView http={http} id="1" />, { wrapper })

    expect(screen.getByText('Loading…')).toBeInTheDocument()
    expect(await screen.findByText('hydrated')).toBeInTheDocument()
  })

  it('offers a retry affordance for a retryable AppError, and retrying can succeed', async () => {
    const http = createStubHttpClient()
    http.failWith(new AppError('server', 'upstream is down'))
    http.respondWith({ data: { note: 'recovered' } })
    const user = userEvent.setup()

    render(<ProbeView http={http} id="1" />, { wrapper })

    expect(await screen.findByRole('alert')).toHaveTextContent('server')
    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(await screen.findByText('recovered')).toBeInTheDocument()
  })

  it('does not offer a retry affordance for a non-retryable AppError', async () => {
    const http = createStubHttpClient()
    http.failWith(new AppError('not_found', 'no such probe'))

    render(<ProbeView http={http} id="missing" />, { wrapper })

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('not_found')
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument()
  })

  it('still renders a safe fallback if something throws a non-AppError value', async () => {
    const http = createStubHttpClient()
    // A port implementation that violates its own contract by rejecting with
    // a raw value — presentation must not crash even when an adapter is buggy.
    http.request = () => Promise.reject(new Error('adapter defect'))

    render(<ProbeView http={http} id="1" />, { wrapper })

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('unknown')
    })
  })
})
