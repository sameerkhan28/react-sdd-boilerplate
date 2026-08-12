import { useTranslation } from 'react-i18next'

import type { AppError } from '@/core/errors'

/**
 * Last-resort fallback for errors that escape every feature boundary.
 *
 * The copy here is intentionally minimal and generic. Product error messaging —
 * tone, wording, illustrations, support links, per-`kind` behaviour — is TBD and
 * must not be invented here (docs/01-product/product-status.md).
 */
export interface RootErrorFallbackProps {
  readonly error: AppError
  readonly onRetry: () => void
}

export function RootErrorFallback({ error, onRetry }: RootErrorFallbackProps) {
  const { t } = useTranslation()

  return (
    <main role="alert" style={{ padding: '2rem', fontFamily: 'system-ui, sans-serif' }}>
      <h1>{t('error.title')}</h1>
      <p>{t('error.description')}</p>
      <p>
        {/* `error.kind` is a technical diagnostic, not natural-language copy — it is never translated. */}
        <code>{error.kind}</code>
      </p>
      <button type="button" onClick={onRetry}>
        {t('error.retry')}
      </button>
    </main>
  )
}
