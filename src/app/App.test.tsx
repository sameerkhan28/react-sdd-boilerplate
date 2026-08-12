import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { App } from '@/app'
import { useServices } from '@/shared/services'
import { createTestI18n } from '@/test/i18n'
import { createTestQueryClient } from '@/test/query-client'
import { createTestServices } from '@/test/services'
import { renderWithProviders } from '@/test/render'

/**
 * Integration test for the application shell: configuration, service injection,
 * providers and routing wired together with fake ports. This is the test that
 * catches provider and composition regressions.
 */
describe('App', () => {
  it('renders the shell with the injected services', () => {
    render(
      <App
        services={createTestServices()}
        queryClient={createTestQueryClient()}
        i18n={createTestI18n()}
      />,
    )

    expect(screen.getByRole('heading', { name: /application shell is running/i })).toBeVisible()
  })

  it('registers no product routes, because no product requirements are approved', () => {
    render(
      <App
        services={createTestServices()}
        queryClient={createTestQueryClient()}
        i18n={createTestI18n()}
      />,
    )

    // Guard against a placeholder quietly becoming product UI. If this fails,
    // read docs/01-product/product-status.md before changing it.
    expect(screen.getByText(/no product routes are registered/i)).toBeVisible()
  })
})

describe('service injection', () => {
  function ShowsBaseUrl() {
    const { config } = useServices()
    return <p>{config.api.baseUrl}</p>
  }

  it('delivers the container to components through the provider', () => {
    renderWithProviders(<ShowsBaseUrl />)

    expect(screen.getByText('https://api.test')).toBeInTheDocument()
  })

  it('fails loudly when used outside the provider, rather than silently misbehaving', () => {
    expect(() => render(<ShowsBaseUrl />)).toThrowError(/ServicesProvider/)
  })
})
