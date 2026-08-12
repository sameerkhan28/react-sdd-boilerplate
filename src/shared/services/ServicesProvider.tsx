/**
 * React binding for the `AppServices` container.
 *
 * Lives in `shared/` rather than `app/` so that both the composition root and
 * features can use it without an `app ⇄ feature` import cycle (ADR-0007).
 */
import type { ReactNode } from 'react'

import type { AppServices } from '@/core/services'

import { ServicesContext } from './services-context'

export interface ServicesProviderProps {
  readonly services: AppServices
  readonly children: ReactNode
}

export function ServicesProvider({ services, children }: ServicesProviderProps) {
  return <ServicesContext value={services}>{children}</ServicesContext>
}
