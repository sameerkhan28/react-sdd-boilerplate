/**
 * A fresh i18next instance per test — mirrors `createTestQueryClient`'s
 * reasoning: sharing one instance across tests would let one test's language
 * change or resource override leak into the next.
 *
 * Uses the same (tiny, infra-only) resource bundle production uses, rather
 * than a separate fixture bundle: there is no real translated product copy
 * yet for a "test-only" bundle to usefully diverge from. Tests exercising
 * translation behaviour specifically (missing keys, interpolation, language
 * switching) pass their own resources via `overrides`.
 */
import { createI18n } from '@/app'

export function createTestI18n(): ReturnType<typeof createI18n> {
  return createI18n()
}
