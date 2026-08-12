/**
 * Architecture-pattern test, not a product feature: proves the documented
 * OpenAPI boundary (ADR-0014) actually holds — generated types stay behind a
 * mapper, the application-facing type is declared (not re-exported from the
 * generated module), and decoding untrusted input still goes through the
 * same `Validator` contract every other adapter uses. Exercises the fixture
 * contract in `src/core/api/openapi/__fixture__.contract.yaml`, which is not
 * the real backend and never will be.
 */
import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import { validationError } from '@/core/errors'
import { zodValidator } from '@/core/validation/adapters'
import type { components } from '@/core/api/openapi/generated/schema'

/**
 * The generated type, used only to keep this mapper honest against the
 * fixture contract — it never appears in the declared type below, and a
 * real feature's infrastructure layer would import it the same way: at the
 * adapter boundary, and no further.
 */
type GeneratedProbe = components['schemas']['Probe']

/**
 * The application-facing contract: declared by hand, per
 * dependency-rules.md §5 ("Domain types are declared, never inferred from a
 * schema") — the same rule applies whether the schema comes from Zod or,
 * as here, from a generated OpenAPI type. Nothing outside this file ever
 * sees `GeneratedProbe`.
 */
export interface ProbeResult {
  readonly id: string
  readonly note: string
}

const probeResponseValidator = zodValidator(z.object({ id: z.string(), note: z.string() }))

/**
 * Stands in for a feature's infrastructure adapter: decodes an untrusted
 * response and maps it to the declared contract. A compile-time check
 * (rather than a cast) that the fixture's generated shape and the declared
 * contract still agree — if the fixture contract's fields ever drift from
 * `ProbeResult`, this line stops compiling.
 */
function toProbeResult(raw: unknown): ProbeResult {
  const decoded = probeResponseValidator.validate(raw)
  if (!decoded.ok) {
    throw validationError('Response did not match the fixture Probe contract', decoded.issues)
  }
  const value: GeneratedProbe = decoded.value
  return { id: value.id, note: value.note }
}

describe('OpenAPI generated-types boundary', () => {
  it('maps a response matching the generated schema to the declared contract', () => {
    const result = toProbeResult({ id: 'p1', note: 'from fixture' })

    expect(result).toEqual({ id: 'p1', note: 'from fixture' })
  })

  it('rejects a response that does not match, through the same Validator every adapter uses', () => {
    expect(() => toProbeResult({ id: 'p1' })).toThrowError(/did not match/i)
  })

  it('never returns the generated type identity, only the declared one', () => {
    const result = toProbeResult({ id: 'p1', note: 'x', extraFieldFromServer: 'ignored' })

    // The declared contract has exactly two fields — nothing the generated
    // type happened to carry leaks through unmapped.
    expect(Object.keys(result).sort()).toEqual(['id', 'note'])
  })
})
