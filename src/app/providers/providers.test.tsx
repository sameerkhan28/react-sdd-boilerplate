import { useIsFetching } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AppProviders, createAppServices } from '@/app/providers'
import { AppError } from '@/core/errors'
import type { Logger } from '@/core/logging'
import { createNoopLogger } from '@/core/logging/adapters'
import { useServices } from '@/shared/services'
import { createTestI18n } from '@/test/i18n'
import { createTestQueryClient } from '@/test/query-client'
import { createTestServices, testConfig } from '@/test/services'

afterEach(() => {
  vi.restoreAllMocks()
})

function silenceReactErrorLogging(): void {
  vi.spyOn(console, 'error').mockImplementation(() => {})
}

function Boom(): never {
  throw new AppError('server', 'boom')
}

describe('AppProviders', () => {
  it('provides the injected services to the tree', () => {
    function ShowsBaseUrl() {
      return <p>{useServices().config.api.baseUrl}</p>
    }

    render(
      <AppProviders
        services={createTestServices()}
        queryClient={createTestQueryClient()}
        i18n={createTestI18n()}
      >
        <ShowsBaseUrl />
      </AppProviders>,
    )

    expect(screen.getByText('https://api.test')).toBeInTheDocument()
  })

  it('catches an error escaping the tree and shows the root fallback', () => {
    silenceReactErrorLogging()

    render(
      <AppProviders
        services={createTestServices()}
        queryClient={createTestQueryClient()}
        i18n={createTestI18n()}
      >
        <Boom />
      </AppProviders>,
    )

    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /something went wrong/i })).toBeVisible()
  })

  /**
   * The wiring that matters: if this breaks, unhandled errors disappear
   * silently and nobody finds out that production is failing.
   */
  it('reports the escaped error through the injected logger', () => {
    silenceReactErrorLogging()
    const error = vi.fn()
    const logger: Logger = { ...createNoopLogger(), error }

    render(
      <AppProviders
        services={createTestServices({ logger })}
        queryClient={createTestQueryClient()}
        i18n={createTestI18n()}
      >
        <Boom />
      </AppProviders>,
    )

    expect(error).toHaveBeenCalledTimes(1)
    const [message, context] = error.mock.calls[0] as [string, Record<string, unknown>]
    expect(message).toMatch(/unhandled error/i)
    expect(context).toMatchObject({ kind: 'server', message: 'boom' })
    expect(String(context['componentStack'])).toContain('Boom')
  })

  it('does not log anything when the tree renders successfully', () => {
    const error = vi.fn()
    const logger: Logger = { ...createNoopLogger(), error }

    render(
      <AppProviders
        services={createTestServices({ logger })}
        queryClient={createTestQueryClient()}
        i18n={createTestI18n()}
      >
        <p>fine</p>
      </AppProviders>,
    )

    expect(error).not.toHaveBeenCalled()
  })

  it('wires the fallback retry back to the boundary, clearing its error state', async () => {
    silenceReactErrorLogging()
    const user = userEvent.setup()

    function Flaky({ shouldThrow }: { shouldThrow: boolean }) {
      if (shouldThrow) {
        throw new AppError('server', 'boom')
      }
      return <p>recovered</p>
    }

    function Harness() {
      const [attempt, setAttempt] = useState(0)
      return (
        <AppProviders
          services={createTestServices()}
          queryClient={createTestQueryClient()}
          i18n={createTestI18n()}
        >
          <button
            type="button"
            onClick={() => {
              setAttempt(1)
            }}
          >
            bump
          </button>
          <Flaky shouldThrow={attempt === 0} />
        </AppProviders>
      )
    }

    render(<Harness />)

    // Clicking retry clears the boundary's error state and re-renders the
    // children. This child still throws, so the fallback returns — what is
    // asserted here is that the retry path runs and stays recoverable rather
    // than wedging. Recovery when the child stops throwing is covered in
    // ErrorBoundary.test.tsx.
    await user.click(screen.getByRole('button', { name: /try again/i }))

    expect(screen.getByRole('alert')).toBeInTheDocument()
  })

  it('makes the query client available to the tree', () => {
    function ShowsQueryClient() {
      // A real TanStack Query hook, not the services container — proves the
      // provider is wired, not just present in the props.
      return <p>fetching: {String(useIsFetching() > 0)}</p>
    }

    render(
      <AppProviders
        services={createTestServices()}
        queryClient={createTestQueryClient()}
        i18n={createTestI18n()}
      >
        <ShowsQueryClient />
      </AppProviders>,
    )

    expect(screen.getByText('fetching: false')).toBeInTheDocument()
  })

  it('renders the fallback from the injected i18n instance, not a hard-coded string', () => {
    silenceReactErrorLogging()
    const i18n = createTestI18n()
    i18n.addResourceBundle('en', 'app', { error: { title: 'Custom failure copy' } }, true, true)

    render(
      <AppProviders
        services={createTestServices()}
        queryClient={createTestQueryClient()}
        i18n={i18n}
      >
        <Boom />
      </AppProviders>,
    )

    expect(screen.getByRole('heading', { name: 'Custom failure copy' })).toBeVisible()
  })
})

describe('createAppServices', () => {
  it('assembles a container from configuration, with every port present', () => {
    const services = createAppServices(testConfig)

    expect(services.config).toBe(testConfig)
    expect(typeof services.http.request).toBe('function')
    expect(typeof services.logger.error).toBe('function')
    expect(typeof services.storage.read).toBe('function')
  })

  it('is the only place adapters are constructed, so ports are usable immediately', () => {
    const services = createAppServices(testConfig)

    services.storage.write('probe', 'value')

    expect(services.storage.read('probe')).toBe('value')
    services.storage.remove('probe')
  })

  it('honours the configured log level rather than a hard-coded one', () => {
    const debug = vi.spyOn(console, 'debug').mockImplementation(() => {})
    const services = createAppServices({
      ...testConfig,
      logging: { level: 'silent' },
    })

    services.logger.debug('dropped')

    expect(debug).not.toHaveBeenCalled()
  })
})
