import { useTranslation } from 'react-i18next'

/**
 * Catch-all route. Generic by necessity — product copy and design are TBD.
 */
export function NotFoundRoute() {
  const { t } = useTranslation()

  return (
    <main style={{ padding: '2rem', fontFamily: 'system-ui, sans-serif' }}>
      <h1>{t('notFound.title')}</h1>
      <p>{t('notFound.description')}</p>
    </main>
  )
}
