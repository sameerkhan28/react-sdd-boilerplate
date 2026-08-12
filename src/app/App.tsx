import type { QueryClient } from '@tanstack/react-query'
import type { i18n } from 'i18next'

import type { AppServices } from '@/core/services'

import { AppProviders } from './providers'
import { AppRouter } from './router'

export interface AppProps {
  /**
   * Injected rather than constructed here so the whole application can be
   * rendered in a test against fake ports.
   */
  readonly services: AppServices
  /** Same reasoning as `services`: constructed once at the composition root. */
  readonly queryClient: QueryClient
  /** Same reasoning as `services`: constructed once at the composition root. */
  readonly i18n: i18n
}

export function App({ services, queryClient, i18n }: AppProps) {
  return (
    <AppProviders services={services} queryClient={queryClient} i18n={i18n}>
      <AppRouter />
    </AppProviders>
  )
}
