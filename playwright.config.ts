import { defineConfig, devices } from '@playwright/test'

const PREVIEW_PORT = 4173
const baseURL = `http://localhost:${PREVIEW_PORT}`
const isCI = process.env.CI !== undefined

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  // A committed `test.only` silently shrinks the suite; fail the CI run instead.
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  // Locally, let Playwright pick the worker count from the host.
  ...(isCI ? { workers: 1 } : {}),
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : [['list']],

  use: {
    baseURL,
    trace: 'on-first-retry',
  },

  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],

  // E2E runs against the production build, so it also validates bundling and
  // configuration — not just application behaviour.
  webServer: {
    command: 'npm run build && npm run preview',
    url: baseURL,
    reuseExistingServer: !isCI,
    timeout: 180_000,
  },
})
