import { use } from 'react'

import { AppError } from '@/core/errors'
import type { AppServices } from '@/core/services'

import { ServicesContext } from './services-context'

/**
 * Access the injected services.
 *
 * Prefer calling this inside feature-level hooks rather than scattering it
 * through the component tree — a component that reads the container directly
 * hides its dependencies.
 */
export function useServices(): AppServices {
  const services = use(ServicesContext)

  if (services === null) {
    throw new AppError(
      'unknown',
      'useServices() was called outside <ServicesProvider>. Wrap the tree in AppProviders.',
    )
  }

  return services
}
