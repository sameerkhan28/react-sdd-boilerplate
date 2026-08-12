import { expect, test } from '@playwright/test'

/**
 * Permanent smoke test.
 *
 * It is the canary for the wiring that unit tests cannot see: environment
 * validation, provider composition, routing, and the production bundle itself.
 * Keep it fast and keep it passing — product journeys belong in their own specs
 * once requirements exist.
 */
test.describe('application shell', () => {
  test('boots and renders without console errors', async ({ page }) => {
    const consoleErrors: string[] = []
    const pageErrors: string[] = []

    page.on('console', (message) => {
      if (message.type() === 'error') {
        consoleErrors.push(message.text())
      }
    })
    page.on('pageerror', (error) => {
      pageErrors.push(error.message)
    })

    await page.goto('/')

    await expect(page.getByRole('heading', { name: /application shell is running/i })).toBeVisible()

    expect(pageErrors, 'uncaught exceptions during boot').toEqual([])
    expect(consoleErrors, 'console errors during boot').toEqual([])
  })

  test('serves the client-side 404 route for an unknown address', async ({ page }) => {
    await page.goto('/this-route-does-not-exist')

    await expect(page.getByRole('heading', { name: /page not found/i })).toBeVisible()
  })
})
