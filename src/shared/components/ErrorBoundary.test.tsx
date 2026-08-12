import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AppError } from '@/core/errors'
import { ErrorBoundary } from '@/shared/components'

/**
 * React logs caught errors to the console; that noise is expected here and is
 * not what these tests are about.
 */
afterEach(() => {
  vi.restoreAllMocks()
})

function silenceReactErrorLogging(): void {
  vi.spyOn(console, 'error').mockImplementation(() => {})
}

function Boom({ error }: { error: unknown }): never {
  throw error
}

function fallback(error: AppError, reset: () => void) {
  return (
    <div>
      <p>Recovered from {error.kind}</p>
      <button type="button" onClick={reset}>
        Retry
      </button>
    </div>
  )
}

describe('ErrorBoundary', () => {
  it('renders children while nothing has failed', () => {
    render(
      <ErrorBoundary fallback={fallback}>
        <p>All good</p>
      </ErrorBoundary>,
    )

    expect(screen.getByText('All good')).toBeInTheDocument()
  })

  it('renders the fallback when a child throws', () => {
    silenceReactErrorLogging()

    render(
      <ErrorBoundary fallback={fallback}>
        <Boom error={new AppError('server', 'boom')} />
      </ErrorBoundary>,
    )

    expect(screen.getByText('Recovered from server')).toBeInTheDocument()
  })

  it('normalises a non-AppError throw into the application error model', () => {
    silenceReactErrorLogging()

    render(
      <ErrorBoundary fallback={fallback}>
        <Boom error={new TypeError('unexpected')} />
      </ErrorBoundary>,
    )

    expect(screen.getByText('Recovered from unknown')).toBeInTheDocument()
  })

  it('reports the error and component stack to the caller', () => {
    silenceReactErrorLogging()
    const onError = vi.fn()

    render(
      <ErrorBoundary fallback={fallback} onError={onError}>
        <Boom error={new AppError('network', 'offline')} />
      </ErrorBoundary>,
    )

    expect(onError).toHaveBeenCalledTimes(1)
    const [reported, componentStack] = onError.mock.calls[0] as [AppError, string | null]
    expect(reported.kind).toBe('network')
    expect(componentStack).toContain('Boom')
  })

  it('does not require an onError reporter', () => {
    silenceReactErrorLogging()

    expect(() =>
      render(
        <ErrorBoundary fallback={fallback}>
          <Boom error={new AppError('server', 'boom')} />
        </ErrorBoundary>,
      ),
    ).not.toThrow()
    expect(screen.getByText('Recovered from server')).toBeInTheDocument()
  })

  it('recovers when reset is called and the child no longer throws', async () => {
    silenceReactErrorLogging()
    const user = userEvent.setup()

    function Flaky() {
      const [shouldThrow, setShouldThrow] = useState(true)
      if (shouldThrow) {
        throw new AppError('server', 'boom')
      }
      return (
        <button
          type="button"
          onClick={() => {
            setShouldThrow(true)
          }}
        >
          Working
        </button>
      )
    }

    function Harness() {
      const [key, setKey] = useState(0)
      return (
        <ErrorBoundary
          key={key}
          fallback={(error, reset) => (
            <button
              type="button"
              onClick={() => {
                setKey((current) => current + 1)
                reset()
              }}
            >
              Retry {error.kind}
            </button>
          )}
        >
          {key === 0 ? <Flaky /> : <p>Recovered content</p>}
        </ErrorBoundary>
      )
    }

    render(<Harness />)

    await user.click(screen.getByRole('button', { name: /retry server/i }))

    expect(screen.getByText('Recovered content')).toBeInTheDocument()
  })
})
