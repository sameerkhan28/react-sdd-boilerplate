import { QueryClient } from '@tanstack/react-query'

/**
 * A fresh `QueryClient` per call — server-state isolation matters in tests as
 * much as in production; sharing one across tests would let cache entries
 * from one test leak into the next.
 *
 * Retries are disabled: TanStack Query's own testing guidance is that
 * production retry/backoff timing only slows tests down and adds flakiness
 * with no signal.
 */
export function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
}
