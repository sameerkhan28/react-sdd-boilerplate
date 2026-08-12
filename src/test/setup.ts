import '@testing-library/jest-dom/vitest'

import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// Testing Library auto-registers cleanup only when Vitest globals are enabled.
// We run without globals (see vite.config.ts), so unmount explicitly — otherwise
// each test renders into a DOM still holding the previous test's markup.
afterEach(() => {
  cleanup()
})
