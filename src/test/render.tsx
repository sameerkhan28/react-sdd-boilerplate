/**
 * Renders a component inside the real provider stack with fake services, so
 * component tests exercise the same wiring the application uses.
 */
import type { QueryClient } from '@tanstack/react-query'
import { QueryClientProvider } from '@tanstack/react-query'
import type { RenderOptions, RenderResult } from '@testing-library/react'
import { render } from '@testing-library/react'
import type { i18n } from 'i18next'
import type { ReactElement, ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'

import type { AppServices } from '@/core/services'
import { ServicesProvider } from '@/shared/services'

import { createTestI18n } from './i18n'
import { createTestQueryClient } from './query-client'
import { createTestServices } from './services'

export interface RenderWithProvidersResult extends RenderResult {
  readonly services: AppServices
  readonly queryClient: QueryClient
}

export function renderWithProviders(
  ui: ReactElement,
  options: {
    services?: Partial<AppServices>
    queryClient?: QueryClient
    i18n?: i18n
  } & Omit<RenderOptions, 'wrapper'> = {},
): RenderWithProvidersResult {
  const {
    services: overrides,
    queryClient: queryClientOverride,
    i18n: i18nOverride,
    ...renderOptions
  } = options
  const services = createTestServices(overrides)
  const queryClient = queryClientOverride ?? createTestQueryClient()
  const i18nInstance = i18nOverride ?? createTestI18n()

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <ServicesProvider services={services}>
        <QueryClientProvider client={queryClient}>
          <I18nextProvider i18n={i18nInstance}>{children}</I18nextProvider>
        </QueryClientProvider>
      </ServicesProvider>
    )
  }

  return { ...render(ui, { wrapper: Wrapper, ...renderOptions }), services, queryClient }
}
