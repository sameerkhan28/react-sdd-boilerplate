/**
 * Application-wide providers.
 *
 * Keep this list short. A provider here is global state by another name — most
 * things belong to a feature, not to the whole application.
 */
import type { QueryClient } from '@tanstack/react-query'
import { QueryClientProvider } from '@tanstack/react-query'
import type { i18n } from 'i18next'
import type { ReactNode } from 'react'
import { I18nextProvider } from 'react-i18next'

import type { AppError } from '@/core/errors'
import type { AppServices } from '@/core/services'
import { ErrorBoundary } from '@/shared/components'
import { ServicesProvider } from '@/shared/services'

import { RootErrorFallback } from './RootErrorFallback'

export interface AppProvidersProps {
  readonly services: AppServices
  readonly queryClient: QueryClient
  readonly i18n: i18n
  readonly children: ReactNode
}

export function AppProviders({ services, queryClient, i18n, children }: AppProvidersProps) {
  const handleError = (error: AppError, componentStack: string | null): void => {
    services.logger.error('Unhandled error reached the root boundary', {
      kind: error.kind,
      message: error.message,
      componentStack,
    })
  }

  return (
    <ServicesProvider services={services}>
      <QueryClientProvider client={queryClient}>
        <I18nextProvider i18n={i18n}>
          <ErrorBoundary
            onError={handleError}
            fallback={(error, reset) => <RootErrorFallback error={error} onRetry={reset} />}
          >
            {children}
          </ErrorBoundary>
        </I18nextProvider>
      </QueryClientProvider>
    </ServicesProvider>
  )
}
