/**
 * Translation resources for the application shell.
 *
 * These are the ONLY strings that exist today, because they are the only
 * copy that exists at all — the shell placeholder, the 404 route, and the
 * root error fallback (dependency-rules.md; product-status.md). No product
 * copy is invented here. Real feature namespaces are added alongside their
 * feature, following the same `<namespace>.json`-shaped object structure.
 *
 * Not translated, per the documented policy: logs, internal error kinds
 * (`AppError.kind`), file paths, and other technical diagnostics — see
 * frontend-architecture.md's translation-key conventions.
 */
export const en = {
  shell: {
    title: 'Application shell is running',
    description:
      'Configuration, services and routing are wired. No product routes are registered ' +
      'because no product requirements have been approved yet.',
    readDocsHint: 'See <code>docs/01-product/product-status.md</code> before adding anything here.',
  },
  notFound: {
    title: 'Page not found',
    description: 'No route is registered for this address.',
  },
  error: {
    title: 'Something went wrong',
    description: 'The application encountered an unexpected error.',
    retry: 'Try again',
  },
} as const

export const defaultNamespace = 'app'

export const i18nResources = {
  en: { [defaultNamespace]: en },
} as const
