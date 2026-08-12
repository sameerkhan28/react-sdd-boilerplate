/**
 * Architecture-pattern test, not a product feature: proves the documented
 * i18next architecture — namespaces, interpolation, language switching, and
 * fallback — actually holds, using a synthetic resource bundle so this file
 * never depends on (or drifts from) the real `i18n-resources.ts` production
 * copy. See frontend-architecture.md §9-equivalent usage and ADR-0016.
 *
 * `createI18n()` itself (the composition-root factory: `i18next.createInstance()`,
 * never the module singleton) is exercised for real by every component test
 * via `src/test/i18n.ts` / `renderWithProviders`. This file demonstrates the
 * *features* of the configuration — multiple namespaces, interpolation, and
 * fallback — which the single-namespace production bundle has no reason to
 * exercise yet.
 */
import i18next from 'i18next'
import { render, screen, waitFor } from '@testing-library/react'
import { I18nextProvider, initReactI18next, useTranslation } from 'react-i18next'
import { describe, expect, it } from 'vitest'

/**
 * Same factory shape as `src/app/providers/create-i18n.ts`
 * (`i18next.createInstance()`, synchronous init, `react.useSuspense: false`)
 * — but with two synthetic namespaces and two languages, and a key present
 * in English only, so fallback has something to prove.
 */
function createProbeI18n() {
  const instance = i18next.createInstance()
  void instance.use(initReactI18next).init({
    lng: 'en',
    fallbackLng: 'en',
    defaultNS: 'common',
    resources: {
      en: {
        common: { greeting: 'Hello, {{name}}!' },
        probe: { title: 'Probe', onlyInEnglish: 'English-only copy' },
      },
      fr: {
        common: { greeting: 'Bonjour, {{name}} !' },
        probe: { title: 'Sonde' },
        // `onlyInEnglish` is deliberately absent from French — this is what
        // proves the fallback-language behaviour below.
      },
    },
    interpolation: { escapeValue: false },
    react: { useSuspense: false },
  })
  return instance
}

/** Reads from two namespaces and interpolates a variable — both ordinary `t()` usage. */
function ProbeCard() {
  const { t } = useTranslation(['common', 'probe'])
  return (
    <div>
      <p data-testid="greeting">{t('common:greeting', { name: 'Ada' })}</p>
      <h1 data-testid="title">{t('probe:title')}</h1>
      <p data-testid="only-in-english">{t('probe:onlyInEnglish')}</p>
    </div>
  )
}

describe('the i18next configuration pattern', () => {
  it('resolves namespaced keys and interpolates a variable', () => {
    const i18n = createProbeI18n()

    render(
      <I18nextProvider i18n={i18n}>
        <ProbeCard />
      </I18nextProvider>,
    )

    expect(screen.getByTestId('greeting')).toHaveTextContent('Hello, Ada!')
    expect(screen.getByTestId('title')).toHaveTextContent('Probe')
  })

  it('re-renders translated text when the active language changes', async () => {
    const i18n = createProbeI18n()

    render(
      <I18nextProvider i18n={i18n}>
        <ProbeCard />
      </I18nextProvider>,
    )

    await i18n.changeLanguage('fr')

    await waitFor(() => {
      expect(screen.getByTestId('greeting')).toHaveTextContent('Bonjour, Ada !')
    })
    expect(screen.getByTestId('title')).toHaveTextContent('Sonde')
  })

  it('falls back to the configured fallback language for a key missing in the active one', async () => {
    const i18n = createProbeI18n()

    render(
      <I18nextProvider i18n={i18n}>
        <ProbeCard />
      </I18nextProvider>,
    )

    await i18n.changeLanguage('fr')

    // French has no `onlyInEnglish` key; `fallbackLng: 'en'` is what keeps
    // this from rendering the missing-key placeholder.
    await waitFor(() => {
      expect(screen.getByTestId('only-in-english')).toHaveTextContent('English-only copy')
    })
  })
})
