import { describe, expect, it } from 'vitest'

import { createAppConfig } from '@/app/config'
import { isAppError } from '@/core/errors'

const minimalEnv = { VITE_API_BASE_URL: 'https://api.example.com' }

describe('createAppConfig', () => {
  it('builds a config from the minimum required environment', () => {
    const config = createAppConfig(minimalEnv)

    expect(config.api.baseUrl).toBe('https://api.example.com')
    expect(config.api.timeoutMs).toBe(15_000)
    expect(config.environment).toBe('development')
    expect(config.logging.level).toBe('debug')
  })

  it('rejects a missing base URL, naming the variable', () => {
    const error = ((): unknown => {
      try {
        return createAppConfig({})
      } catch (thrown) {
        return thrown
      }
    })()

    expect(isAppError(error)).toBe(true)
    expect(error).toMatchObject({ kind: 'validation' })
    expect((error as Error).message).toContain('VITE_API_BASE_URL')
  })

  it('rejects a base URL that is not absolute', () => {
    expect(() => createAppConfig({ VITE_API_BASE_URL: '/api' })).toThrowError(/VITE_API_BASE_URL/)
  })

  it('strips trailing slashes so path joining is predictable', () => {
    const config = createAppConfig({ VITE_API_BASE_URL: 'https://api.example.com/v1//' })

    expect(config.api.baseUrl).toBe('https://api.example.com/v1')
  })

  it('coerces the timeout and enforces its bounds', () => {
    expect(createAppConfig({ ...minimalEnv, VITE_API_TIMEOUT_MS: '30000' }).api.timeoutMs).toBe(
      30_000,
    )

    expect(() => createAppConfig({ ...minimalEnv, VITE_API_TIMEOUT_MS: '10' })).toThrowError(
      /VITE_API_TIMEOUT_MS/,
    )
    expect(() => createAppConfig({ ...minimalEnv, VITE_API_TIMEOUT_MS: '999999' })).toThrowError(
      /VITE_API_TIMEOUT_MS/,
    )
    expect(() => createAppConfig({ ...minimalEnv, VITE_API_TIMEOUT_MS: 'soon' })).toThrowError(
      /VITE_API_TIMEOUT_MS/,
    )
  })

  it('derives the environment from Vite MODE when not declared explicitly', () => {
    expect(createAppConfig({ ...minimalEnv, MODE: 'production' }).environment).toBe('production')
    expect(createAppConfig({ ...minimalEnv, MODE: 'test' }).environment).toBe('test')
    expect(createAppConfig({ ...minimalEnv, MODE: 'anything-else' }).environment).toBe(
      'development',
    )
  })

  it('prefers an explicit VITE_APP_ENV over MODE', () => {
    const config = createAppConfig({ ...minimalEnv, MODE: 'production', VITE_APP_ENV: 'test' })

    expect(config.environment).toBe('test')
  })

  it('rejects an unknown environment name', () => {
    expect(() => createAppConfig({ ...minimalEnv, VITE_APP_ENV: 'staging' })).toThrowError(
      /VITE_APP_ENV/,
    )
  })

  it('defaults logging to warn in production and debug elsewhere', () => {
    expect(createAppConfig({ ...minimalEnv, MODE: 'production' }).logging.level).toBe('warn')
    expect(createAppConfig(minimalEnv).logging.level).toBe('debug')
  })

  it('honours an explicit log level', () => {
    expect(
      createAppConfig({ ...minimalEnv, MODE: 'production', VITE_LOG_LEVEL: 'debug' }).logging.level,
    ).toBe('debug')
  })

  it('rejects an unknown log level', () => {
    expect(() => createAppConfig({ ...minimalEnv, VITE_LOG_LEVEL: 'verbose' })).toThrowError(
      /VITE_LOG_LEVEL/,
    )
  })

  it('ignores undeclared variables instead of failing', () => {
    expect(() => createAppConfig({ ...minimalEnv, VITE_SOMETHING_UNKNOWN: 'x' })).not.toThrow()
  })

  it('returns a frozen config so nothing can mutate it at runtime', () => {
    const config = createAppConfig(minimalEnv)

    expect(Object.isFrozen(config)).toBe(true)
    expect(Object.isFrozen(config.api)).toBe(true)
  })
})
