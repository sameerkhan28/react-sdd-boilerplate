import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { App, createAppServices, createI18n, createQueryClient } from './app'

const container = document.getElementById('root')

if (container === null) {
  throw new Error('Root element #root is missing from index.html.')
}

// Configuration is validated here. An invalid environment fails immediately and
// loudly rather than surfacing as a confusing error later.
const services = createAppServices()
const queryClient = createQueryClient(services.logger)
const i18n = createI18n()

createRoot(container).render(
  <StrictMode>
    <App services={services} queryClient={queryClient} i18n={i18n} />
  </StrictMode>,
)
