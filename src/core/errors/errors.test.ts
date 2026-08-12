import { describe, expect, it } from 'vitest'

import { AppError, isAppError, toAppError, validationError } from '@/core/errors'

describe('AppError', () => {
  it('marks transient kinds as retryable and terminal kinds as not', () => {
    expect(new AppError('network', 'offline').retryable).toBe(true)
    expect(new AppError('timeout', 'slow').retryable).toBe(true)
    expect(new AppError('server', 'boom').retryable).toBe(true)
    expect(new AppError('rate_limited', 'slow down').retryable).toBe(true)

    expect(new AppError('unauthorized', 'nope').retryable).toBe(false)
    expect(new AppError('not_found', 'gone').retryable).toBe(false)
    expect(new AppError('validation', 'bad').retryable).toBe(false)
  })

  it('lets the caller override retryability', () => {
    expect(new AppError('network', 'offline', { retryable: false }).retryable).toBe(false)
  })

  it('is a real Error, so it works with instanceof, throw and stack traces', () => {
    const error = new AppError('unknown', 'boom')

    expect(error).toBeInstanceOf(Error)
    expect(isAppError(error)).toBe(true)
    expect(error.name).toBe('AppError')
    expect(error.message).toBe('boom')
  })

  it('preserves the underlying cause for logging', () => {
    const cause = new Error('socket hang up')
    expect(new AppError('network', 'failed', { cause }).cause).toBe(cause)
  })
})

describe('toAppError', () => {
  it('passes an existing AppError through unchanged', () => {
    const original = new AppError('forbidden', 'nope')
    expect(toAppError(original)).toBe(original)
  })

  it('classifies an aborted operation as canceled', () => {
    const abort = new DOMException('The operation was aborted.', 'AbortError')
    expect(toAppError(abort).kind).toBe('canceled')
  })

  it('classifies a timeout exception as a timeout', () => {
    const timeout = new DOMException('Timed out.', 'TimeoutError')
    expect(toAppError(timeout).kind).toBe('timeout')
  })

  it('uses the adapter-supplied fallback kind for unclassifiable errors', () => {
    const result = toAppError(new TypeError('Failed to fetch'), 'network')

    expect(result.kind).toBe('network')
    expect(result.message).toBe('Failed to fetch')
  })

  it('handles non-Error values without losing them', () => {
    const result = toAppError('something odd')

    expect(result.kind).toBe('unknown')
    expect(result.cause).toBe('something odd')
  })

  it('defaults to unknown when no fallback is given', () => {
    expect(toAppError(new Error('boom')).kind).toBe('unknown')
  })
})

describe('validationError', () => {
  it('summarises the issues in the message and keeps them structured', () => {
    const error = validationError('Invalid configuration', [
      { path: ['api', 'baseUrl'], message: 'must be an absolute URL' },
      { path: [], message: 'is required' },
    ])

    expect(error.kind).toBe('validation')
    expect(error.message).toContain('api.baseUrl: must be an absolute URL')
    expect(error.message).toContain('(root): is required')
    expect(error.issues).toHaveLength(2)
  })
})
