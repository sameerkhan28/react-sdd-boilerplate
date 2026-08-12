/**
 * Architecture-pattern test, not a product feature: proves the documented
 * validation architecture — parsing untrusted input and enforcing a business
 * rule are two different jobs behind the *same* `Validator` contract, and
 * either can be swapped independently of the other. See
 * dependency-rules.md §5 and ADR-0006.
 *
 * `src/core/validation/validation.test.ts` and
 * `src/core/validation/adapters/zod-validator.test.ts` already test each half
 * in isolation; this file demonstrates the boundary between them, which
 * neither of those files is the right place to show.
 */
import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import { validationError } from '@/core/errors'
import type { Rule, Validator } from '@/core/validation'
import { fromRules, invalid, issue, valid } from '@/core/validation'
import { zodValidator } from '@/core/validation/adapters'

interface Booking {
  readonly seats: number
}

/**
 * A genuine business rule: plain TypeScript, no schema library. This is what
 * `Validator` stays authoritative for regardless of which library parses the
 * untrusted input above it.
 */
const seatsWithinCapacity: Rule<Booking> = (booking) =>
  booking.seats <= 4 ? null : issue('exceeds the 4-seat limit', { path: ['seats'], code: 'limit' })

const businessValidator = fromRules([seatsWithinCapacity])

/** Parsing untrusted input: today, Zod. */
const zodShapeValidator: Validator<Booking> = zodValidator(z.object({ seats: z.number().int() }))

/**
 * The same shape check, hand-written — stands in for "replace Zod with
 * something else." Same contract, same semantics, zero dependents changed.
 */
const handWrittenShapeValidator: Validator<Booking> = {
  validate(input) {
    if (
      typeof input === 'object' &&
      input !== null &&
      'seats' in input &&
      typeof input.seats === 'number' &&
      Number.isInteger(input.seats)
    ) {
      return valid({ seats: input.seats })
    }
    return invalid([{ path: ['seats'], message: 'expected an integer' }])
  },
}

/**
 * Application-layer shape: parse, then apply business policy. Neither step
 * knows which library — or whether any library — implements the other.
 */
function acceptBooking(shape: Validator<Booking>, input: unknown): Booking {
  const parsed = shape.validate(input)
  if (!parsed.ok) {
    throw validationError('Malformed booking', parsed.issues)
  }

  const accepted = businessValidator.validate(parsed.value)
  if (!accepted.ok) {
    throw validationError('Booking rejected', accepted.issues)
  }

  return accepted.value
}

describe('parsing and business rules stay independent behind one Validator contract', () => {
  it('accepts input that is both well-shaped and within policy', () => {
    expect(acceptBooking(zodShapeValidator, { seats: 2 })).toEqual({ seats: 2 })
  })

  it('rejects malformed input during parsing, before the business rule ever runs', () => {
    expect(() => acceptBooking(zodShapeValidator, { seats: 'two' })).toThrow(/malformed booking/i)
  })

  it('rejects well-shaped input that violates the business rule', () => {
    expect(() => acceptBooking(zodShapeValidator, { seats: 10 })).toThrow(/booking rejected/i)
  })

  it('produces a validation AppError carrying structured issues, not a library exception', () => {
    let caught: unknown
    try {
      acceptBooking(zodShapeValidator, { seats: 10 })
    } catch (error) {
      caught = error
    }
    expect(caught).toMatchObject({ kind: 'validation', issues: [{ code: 'limit' }] })
  })

  it('keeps the business rule outcome identical after replacing the shape validator', () => {
    // This is the replacement test from dependency-rules.md §5: swapping the
    // parsing implementation changes nothing about the business decision.
    const withZod = acceptBooking(zodShapeValidator, { seats: 3 })
    const withoutZod = acceptBooking(handWrittenShapeValidator, { seats: 3 })

    expect(withZod).toEqual(withoutZod)
  })

  it('never lets a business rule short-circuit its own testability', () => {
    // The rule under test needs no Validator, no shape library, and no
    // application wiring to exercise directly.
    expect(seatsWithinCapacity({ seats: 4 })).toBeNull()
    expect(seatsWithinCapacity({ seats: 5 })?.code).toBe('limit')
  })
})
