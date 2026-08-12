/**
 * The port aggregate: everything the application receives from the composition
 * root.
 *
 * Deliberately framework-free so that application-layer code can reference this
 * type without importing React. The React binding lives in `@/shared/services`
 * (ADR-0007).
 *
 * Functions should take the specific ports they need, not the whole container:
 *
 *     function loadThing(http: HttpClient, id: string) { … }   // preferred
 *     function loadThing(services: AppServices, id: string)    // avoid
 */
import type { HttpClient } from '@/core/api'
import type { AppConfig } from '@/core/configuration'
import type { Logger } from '@/core/logging'
import type { KeyValueStorage } from '@/core/storage'

export interface AppServices {
  readonly config: AppConfig
  readonly http: HttpClient
  readonly logger: Logger
  readonly storage: KeyValueStorage
}
