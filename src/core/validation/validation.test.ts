import { describe, expect, it } from 'vitest'

import type { Rule } from '@/core/validation'
import { describeIssues, fromRules, issue } from '@/core/validation'

/**
 * These tests double as the demonstration that business rules need no library:
 * a rule is a pure function, and `fromRules` lifts it into the contract.
 */
describe('fromRules', () => {
  interface Booking {
    readonly seats: number
    readonly reference: string
  }

  const mustHaveSeats: Rule<Booking> = (booking) =>
    booking.seats > 0 ? null : issue('at least one seat is required', { path: ['seats'] })

  const mustHaveReference: Rule<Booking> = (booking) =>
    booking.reference.length > 0
      ? null
      : issue('a reference is required', { path: ['reference'], code: 'required' })

  const validator = fromRules([mustHaveSeats, mustHaveReference])

  it('returns the value when every rule passes', () => {
    const booking: Booking = { seats: 2, reference: 'ABC' }
    const result = validator.validate(booking)

    expect(result.ok).toBe(true)
    expect(result.ok && result.value).toBe(booking)
  })

  it('reports every violation at once, not just the first', () => {
    const result = validator.validate({ seats: 0, reference: '' })

    expect(result.ok).toBe(false)
    expect(result.ok === false && result.issues).toHaveLength(2)
  })

  it('preserves path and code so callers can locate and branch on a failure', () => {
    const result = validator.validate({ seats: 1, reference: '' })

    expect(result.ok).toBe(false)
    if (result.ok) return

    expect(result.issues[0]).toEqual({
      path: ['reference'],
      message: 'a reference is required',
      code: 'required',
    })
  })

  it('never throws for invalid input', () => {
    expect(() => validator.validate({ seats: -1, reference: '' })).not.toThrow()
  })
})

describe('issue', () => {
  it('defaults to the root path and omits an absent code', () => {
    expect(issue('is wrong')).toEqual({ path: [], message: 'is wrong' })
  })
})

describe('describeIssues', () => {
  it('renders a diagnostic line naming each location', () => {
    const described = describeIssues([
      { path: ['api', 'timeoutMs'], message: 'too small' },
      { path: [], message: 'is required' },
    ])

    expect(described).toBe('api.timeoutMs: too small; (root): is required')
  })
})
