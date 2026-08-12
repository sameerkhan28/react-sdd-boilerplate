/**
 * The composition root.
 *
 * This is the ONLY module that constructs concrete adapters. Swapping any
 * technology — HTTP transport, logging destination, storage backend — is a
 * change to this file plus a new adapter. No feature, application, or domain
 * code is affected.
 */
import { createAxiosHttpClient } from '@/core/api/adapters'
import type { AppConfig } from '@/core/configuration'
import { createConsoleLogger } from '@/core/logging/adapters'
import type { AppServices } from '@/core/services'
import { createWebStorage } from '@/core/storage/adapters'

import { createAppConfig } from '../config'

export function createAppServices(config: AppConfig = createAppConfig()): AppServices {
  const logger = createConsoleLogger({ level: config.logging.level })

  return {
    config,
    logger,
    storage: createWebStorage('local'),
    http: createAxiosHttpClient({
      baseUrl: config.api.baseUrl,
      defaultTimeoutMs: config.api.timeoutMs,
      logger: logger.child({ component: 'http' }),
    }),
  }
}
