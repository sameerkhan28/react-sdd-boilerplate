import { afterEach, describe, expect, it, vi } from 'vitest'

import { isAppError } from '@/core/errors'
import type { KeyValueStorage } from '@/core/storage'
import { createMemoryStorage, createWebStorage } from '@/core/storage/adapters'

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
  sessionStorage.clear()
})

/**
 * The behaviour every `KeyValueStorage` implementation must exhibit.
 *
 * This suite is the acceptance criteria for a replacement adapter (IndexedDB,
 * cookies, a remote store): a new implementation is correct when it passes this
 * unchanged. Running it against both adapters is what keeps the port honest —
 * previously only the in-memory fake, the one that cannot fail, was tested.
 */
function describeKeyValueStorageContract(name: string, create: () => KeyValueStorage): void {
  describe(`${name} satisfies the KeyValueStorage contract`, () => {
    it('returns null for a key that was never written', () => {
      expect(create().read('missing')).toBeNull()
    })

    it('round-trips a written value', () => {
      const storage = create()
      storage.write('a', 'one')

      expect(storage.read('a')).toBe('one')
    })

    it('overwrites an existing value', () => {
      const storage = create()
      storage.write('a', 'one')
      storage.write('a', 'two')

      expect(storage.read('a')).toBe('two')
    })

    it('preserves values verbatim, including empty strings', () => {
      const storage = create()
      storage.write('empty', '')
      storage.write('json', '{"nested":"value"}')

      expect(storage.read('empty')).toBe('')
      expect(storage.read('json')).toBe('{"nested":"value"}')
    })

    it('removes only the requested key', () => {
      const storage = create()
      storage.write('a', 'one')
      storage.write('b', 'two')

      storage.remove('a')

      expect(storage.read('a')).toBeNull()
      expect(storage.read('b')).toBe('two')
    })

    it('treats removing an absent key as a no-op', () => {
      const storage = create()

      expect(() => {
        storage.remove('never-existed')
      }).not.toThrow()
    })

    it('lists the keys it holds', () => {
      const storage = create()
      storage.write('a', 'one')
      storage.write('b', 'two')

      expect([...storage.keys()].sort()).toEqual(['a', 'b'])
    })

    it('reflects removals in keys()', () => {
      const storage = create()
      storage.write('a', 'one')
      storage.remove('a')

      expect(storage.keys()).not.toContain('a')
    })
  })
}

describeKeyValueStorageContract('createMemoryStorage', () => createMemoryStorage())
describeKeyValueStorageContract('createWebStorage', () => createWebStorage('local'))

describe('createMemoryStorage', () => {
  it('accepts seeded values', () => {
    const storage = createMemoryStorage({ seeded: 'value' })

    expect(storage.read('seeded')).toBe('value')
  })

  it('does not share state between instances', () => {
    const first = createMemoryStorage()
    first.write('a', 'one')

    expect(createMemoryStorage().read('a')).toBeNull()
  })
})

describe('createWebStorage', () => {
  it('targets the requested Web Storage area', () => {
    createWebStorage('local').write('scope', 'local-value')
    createWebStorage('session').write('scope', 'session-value')

    expect(localStorage.getItem('scope')).toBe('local-value')
    expect(sessionStorage.getItem('scope')).toBe('session-value')
  })

  it('defaults to localStorage', () => {
    createWebStorage().write('defaulted', 'yes')

    expect(localStorage.getItem('defaulted')).toBe('yes')
  })

  describe('failure handling', () => {
    it('raises a storage AppError when a write is rejected', () => {
      // The realistic case: quota exceeded, or Safari private browsing.
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('exceeded', 'QuotaExceededError')
      })

      const thrown = ((): unknown => {
        try {
          createWebStorage('local').write('a', 'one')
          return null
        } catch (error) {
          return error
        }
      })()

      expect(isAppError(thrown)).toBe(true)
      expect(thrown).toMatchObject({ kind: 'storage', retryable: false })
    })

    it('returns null instead of throwing when a read is rejected', () => {
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new DOMException('denied', 'SecurityError')
      })

      expect(createWebStorage('local').read('a')).toBeNull()
    })

    it('returns an empty key list rather than throwing when enumeration is rejected', () => {
      const storage = createWebStorage('local')
      storage.write('a', 'one')
      vi.spyOn(Object, 'keys').mockImplementation(() => {
        throw new DOMException('denied', 'SecurityError')
      })

      expect(storage.keys()).toEqual([])
    })

    it('swallows a failed removal — a stale value is not worth crashing over', () => {
      vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
        throw new DOMException('denied', 'SecurityError')
      })

      expect(() => {
        createWebStorage('local').remove('a')
      }).not.toThrow()
    })
  })

  describe('when Web Storage is unavailable', () => {
    /**
     * Blocked cookies and some privacy modes make the *property access itself*
     * throw, not just its methods — so the adapter has to guard the lookup, not
     * only the calls.
     */
    function withUnavailableLocalStorage(run: () => void): void {
      const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        get() {
          throw new DOMException('denied', 'SecurityError')
        },
      })
      try {
        run()
      } finally {
        if (original === undefined) {
          delete (globalThis as { localStorage?: unknown }).localStorage
        } else {
          Object.defineProperty(globalThis, 'localStorage', original)
        }
      }
    }

    it('falls back to memory and stays fully functional', () => {
      withUnavailableLocalStorage(() => {
        const storage = createWebStorage('local')

        expect(() => {
          storage.write('a', 'one')
        }).not.toThrow()
        expect(storage.read('a')).toBe('one')
        expect(storage.keys()).toEqual(['a'])

        storage.remove('a')
        expect(storage.read('a')).toBeNull()
      })
    })

    it('does not fall back when only the other area is unavailable', () => {
      withUnavailableLocalStorage(() => {
        createWebStorage('session').write('a', 'one')
      })

      expect(sessionStorage.getItem('a')).toBe('one')
    })
  })
})
