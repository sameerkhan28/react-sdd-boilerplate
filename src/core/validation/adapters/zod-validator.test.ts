import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import { zodValidator } from '@/core/validation/adapters'

/**
 * Contract tests for the validation adapter. Any replacement for Zod must
 * satisfy exactly these expectations — that is what makes the swap safe.
 */
describe('zodValidator', () => {
  const validator = zodValidator(
    z.object({
      id: z.number().int(),
      name: z.string().min(1),
      tags: z.array(z.string()).optional(),
    }),
  )

  it('returns the parsed value on success', () => {
    const result = validator.validate({ id: 1, name: 'thing' })

    expect(result.ok).toBe(true)
    expect(result.ok && result.value).toEqual({ id: 1, name: 'thing' })
  })

  it('translates failures into contract issues rather than throwing', () => {
    const result = validator.validate({ id: 'nope', name: '' })

    expect(result.ok).toBe(false)
    if (result.ok) return

    expect(result.issues.length).toBeGreaterThanOrEqual(2)
    for (const found of result.issues) {
      expect(typeof found.message).toBe('string')
      expect(Array.isArray(found.path)).toBe(true)
    }
  })

  it('maps the path so callers can locate the offending field', () => {
    const result = validator.validate({ id: 1, name: 'ok', tags: [1] })

    expect(result.ok).toBe(false)
    expect(result.ok === false && result.issues[0]?.path).toEqual(['tags', 0])
  })

  it('does not leak library error objects into the result', () => {
    const result = validator.validate(null)

    expect(result.ok).toBe(false)
    if (result.ok) return

    for (const found of result.issues) {
      expect(Object.keys(found).sort()).toEqual(['code', 'message', 'path'])
    }
  })
})
