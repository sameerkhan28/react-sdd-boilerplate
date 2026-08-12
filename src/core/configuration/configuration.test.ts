import { afterEach, describe, expect, it, vi } from 'vitest'

import { readEnvironment } from '@/core/configuration'

afterEach(() => {
  vi.unstubAllEnvs()
})

/**
 * `readEnvironment` is the single point of environment access in the whole
 * application, so its normalisation and immutability guarantees are what every
 * other layer relies on. A replacement reader must satisfy exactly this.
 */
describe('readEnvironment', () => {
  it('exposes declared VITE_ variables as strings', () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.example.com')

    expect(readEnvironment()['VITE_API_BASE_URL']).toBe('https://api.example.com')
  })

  it('includes the Vite mode, so configuration can derive the environment', () => {
    expect(readEnvironment()['MODE']).toBe('test')
  })

  it('normalises boolean flags to strings rather than leaking their type', () => {
    const env = readEnvironment()

    // Vite exposes DEV/PROD as booleans; the contract is Record<string, string>.
    expect(typeof env['DEV']).toBe('string')
    expect(['true', 'false']).toContain(env['DEV'])
    expect(typeof env['PROD']).toBe('string')
  })

  it('reports an absent variable as undefined, not as an empty string', () => {
    expect(readEnvironment()['VITE_DEFINITELY_NOT_SET']).toBeUndefined()
  })

  it('preserves an explicitly empty value', () => {
    vi.stubEnv('VITE_EMPTY_ON_PURPOSE', '')

    expect(readEnvironment()['VITE_EMPTY_ON_PURPOSE']).toBe('')
  })

  it('returns a frozen record', () => {
    expect(Object.isFrozen(readEnvironment())).toBe(true)
  })

  it('cannot be mutated by a caller', () => {
    const env: Record<string, string | undefined> = readEnvironment()

    // Modules are strict mode, so writing to a frozen object throws rather than
    // failing silently — callers cannot corrupt configuration for anyone else.
    expect(() => {
      env['MODE'] = 'tampered'
    }).toThrow(TypeError)
    expect(readEnvironment()['MODE']).toBe('test')
  })

  it('returns an independent snapshot on each call', () => {
    vi.stubEnv('VITE_SNAPSHOT_CHECK', 'first')
    const before = readEnvironment()

    vi.stubEnv('VITE_SNAPSHOT_CHECK', 'second')
    const after = readEnvironment()

    expect(before['VITE_SNAPSHOT_CHECK']).toBe('first')
    expect(after['VITE_SNAPSHOT_CHECK']).toBe('second')
  })
})
