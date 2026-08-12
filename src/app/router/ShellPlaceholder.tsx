import { Trans, useTranslation } from 'react-i18next'

/**
 * Placeholder for the index route.
 *
 * It exists so the application shell has something to render and so the E2E
 * smoke test has something to assert. It is NOT product UI: there are no
 * approved product requirements, so there is nothing to build yet
 * (docs/01-product/product-status.md).
 *
 * Delete this component when the first real route is registered.
 */
export function ShellPlaceholder() {
  const { t } = useTranslation()

  return (
    <main style={{ padding: '2rem', fontFamily: 'system-ui, sans-serif', lineHeight: 1.6 }}>
      <h1>{t('shell.title')}</h1>
      <p>{t('shell.description')}</p>
      <p>
        <Trans i18nKey="shell.readDocsHint">
          See <code>docs/01-product/product-status.md</code> before adding anything here.
        </Trans>
      </p>
    </main>
  )
}
