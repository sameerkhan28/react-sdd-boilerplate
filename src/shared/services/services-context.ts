import { createContext } from 'react'

import type { AppServices } from '@/core/services'

/** Internal to this module. Consumers use `ServicesProvider` and `useServices`. */
export const ServicesContext = createContext<AppServices | null>(null)
