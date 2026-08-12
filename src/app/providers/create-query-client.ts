/**
 * Server-state client (ADR-0012).
 *
 * Constructed here, at the composition root, exactly like `createAppServices` —
 * not inside a component, and not constructed by a feature. Presentation
 * consumes it through TanStack Query's own `QueryClientProvider`/hooks
 * directly (mirroring ADR-0011's decision not to wrap React Router: a
 * wrapper here would duplicate a large API for no replaceability gain, since
 * "server state" IS what TanStack Query owns — there is no separate stable
 * concept behind it to protect).
 *
 * Query-key convention (frontend-architecture.md §10): a feature's
 * `application/` layer owns a small, plain, framework-free key-factory object
 * (e.g. `export const thingKeys = { all: ['thing'] as const, detail: (id) =>
 * ['thing', 'detail', id] as const }`) — just tuples, no TanStack import — and
 * presentation hooks reference it. This keeps "what identifies this data"
 * (a data-shape question) out of the presentation layer, without pulling
 * TanStack Query into application code.
 */
import { QueryCache, QueryClient } from '@tanstack/react-query'

import { isAppError } from '@/core/errors'
import type { Logger } from '@/core/logging'

/**
 * Caps retries for transient failures. Deliberately conservative and applied
 * only to queries: mutations keep TanStack Query's own default of no
 * automatic retry, because a mutation is a side effect and blindly retrying
 * one requires knowing it is idempotent — a per-endpoint fact this foundation
 * cannot know ahead of a real API contract.
 */
const MAX_QUERY_RETRIES = 2

export function createQueryClient(logger: Logger): QueryClient {
  const queryLogger = logger.child({ component: 'query' })

  const queryCache = new QueryCache({
    // The HTTP adapter has already converted every failure to `AppError`
    // before it reaches here (ADR-0005/ADR-0017), so there is nothing left
    // to normalise — this callback exists purely to log, not to translate.
    onError: (error, query) => {
      queryLogger.warn('Query failed', {
        queryKey: JSON.stringify(query.queryKey),
        kind: isAppError(error) ? error.kind : 'unknown',
      })
    },
  })

  return new QueryClient({
    queryCache,
    defaultOptions: {
      queries: {
        // Reuses the retryability the error model already computed, instead
        // of re-deciding it here. staleTime/gcTime are left at TanStack
        // Query's own defaults: per-resource freshness is a product decision
        // (docs/01-product/product-status.md) with nothing to tune yet.
        retry: (failureCount, error) =>
          isAppError(error) && error.retryable && failureCount < MAX_QUERY_RETRIES,
      },
    },
  })
}
