import { afterEach, describe, expect, it, vi } from 'vitest'

import { createConsoleLogger, createNoopLogger } from '@/core/logging/adapters'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('createConsoleLogger', () => {
  it('drops entries below the configured level', () => {
    const debug = vi.spyOn(console, 'debug').mockImplementation(() => {})
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    const logger = createConsoleLogger({ level: 'warn' })
    logger.debug('not emitted')
    logger.warn('emitted')

    expect(debug).not.toHaveBeenCalled()
    expect(warn).toHaveBeenCalledWith('emitted')
  })

  it('emits nothing at all when silent', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})

    createConsoleLogger({ level: 'silent' }).error('suppressed')

    expect(error).not.toHaveBeenCalled()
  })

  it('passes structured context alongside the message', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})

    createConsoleLogger({ level: 'debug' }).info('request', { status: 200 })

    expect(info).toHaveBeenCalledWith('request', { status: 200 })
  })

  it('merges child context into every entry, with the call site winning', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})

    const logger = createConsoleLogger({ level: 'debug' }).child({ component: 'http', keep: 1 })
    logger.error('failed', { component: 'override' })

    expect(error).toHaveBeenCalledWith('failed', { component: 'override', keep: 1 })
  })

  it('child loggers inherit the level', () => {
    const debug = vi.spyOn(console, 'debug').mockImplementation(() => {})

    createConsoleLogger({ level: 'error' }).child({ a: 1 }).debug('dropped')

    expect(debug).not.toHaveBeenCalled()
  })
})

describe('createNoopLogger', () => {
  it('discards everything and still satisfies the contract', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const logger = createNoopLogger()

    logger.info('nothing')
    logger.child({ a: 1 }).error('nothing')

    expect(info).not.toHaveBeenCalled()
  })
})
