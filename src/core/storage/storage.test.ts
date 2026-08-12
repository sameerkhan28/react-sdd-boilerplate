import { describe, expect, it } from 'vitest'

import { isAppError } from '@/core/errors'
import { createJsonStore } from '@/core/storage'
import { createMemoryStorage } from '@/core/storage/adapters'
import type { Validator } from '@/core/validation'
import { invalid, valid } from '@/core/validation'

interface Preferences {
  readonly density: 'compact' | 'comfortable'
}

const preferencesValidator: Validator<Preferences> = {
  validate: (input) => {
    if (
      typeof input === 'object' &&
      input !== null &&
      'density' in input &&
      (input.density === 'compact' || input.density === 'comfortable')
    ) {
      return valid(input as Preferences)
    }
    return invalid([{ path: ['density'], message: 'must be compact or comfortable' }])
  },
}

describe('createJsonStore', () => {
  it('round-trips a value', () => {
    const store = createJsonStore(createMemoryStorage(), 'prefs', preferencesValidator)

    store.write({ density: 'compact' })

    expect(store.read()).toEqual({ density: 'compact' })
  })

  it('returns null when nothing is stored', () => {
    const store = createJsonStore(createMemoryStorage(), 'prefs', preferencesValidator)

    expect(store.read()).toBeNull()
  })

  it('returns null rather than throwing when the stored value is corrupt', () => {
    const storage = createMemoryStorage({ prefs: '{not json' })
    const store = createJsonStore(storage, 'prefs', preferencesValidator)

    expect(store.read()).toBeNull()
  })

  it('returns null when a stored value no longer matches the expected shape', () => {
    // The realistic case: an older release wrote a different shape.
    const storage = createMemoryStorage({ prefs: '{"density":"spacious"}' })
    const store = createJsonStore(storage, 'prefs', preferencesValidator)

    expect(store.read()).toBeNull()
  })

  it('clears only its own key', () => {
    const storage = createMemoryStorage({ other: 'keep' })
    const store = createJsonStore(storage, 'prefs', preferencesValidator)
    store.write({ density: 'comfortable' })

    store.clear()

    expect(store.read()).toBeNull()
    expect(storage.read('other')).toBe('keep')
  })

  it('raises a storage error for values that cannot be serialised', () => {
    const store = createJsonStore(
      createMemoryStorage(),
      'prefs',
      preferencesValidator as unknown as Validator<unknown>,
    )
    const circular: Record<string, unknown> = {}
    circular['self'] = circular

    const thrown = ((): unknown => {
      try {
        store.write(circular)
        return null
      } catch (error) {
        return error
      }
    })()

    expect(isAppError(thrown)).toBe(true)
    expect(thrown).toMatchObject({ kind: 'storage' })
  })
})
