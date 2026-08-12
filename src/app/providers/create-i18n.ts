/**
 * i18n instance (ADR-0016).
 *
 * A fresh instance via `createInstance()`, not the module-level default
 * singleton `i18next` exports — constructing it here, at the composition
 * root, keeps this consistent with every other adapter/client in `app/
 * providers` (coding-standards.md §4: no module-level side effects outside
 * `main.tsx`) and lets tests create their own isolated instance instead of
 * sharing global i18next state.
 *
 * Initializes synchronously: with resources supplied inline and no backend
 * plugin, i18next resolves `init()` within the same tick (verified against
 * i18next's own source during implementation), so `t()` and rendered
 * components see translated text on the very first render — no `waitFor`
 * needed anywhere this is used.
 */
import i18next from 'i18next'
import type { i18n } from 'i18next'
import { initReactI18next } from 'react-i18next'

import { defaultNamespace, i18nResources } from './i18n-resources'

export function createI18n(): i18n {
  const instance = i18next.createInstance()
  void instance.use(initReactI18next).init({
    lng: 'en',
    fallbackLng: 'en',
    defaultNS: defaultNamespace,
    resources: i18nResources,
    interpolation: { escapeValue: false },
    // No console noise for a missing key in normal operation; presentation
    // code catching a missing translation is a development-time concern.
    react: { useSuspense: false },
  })
  return instance
}
