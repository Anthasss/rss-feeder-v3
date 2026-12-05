import { describe, expect, it } from 'vitest'
import { getErrorMessage } from './error'

describe('getErrorMessage', () => {
  it('returns the error message when error is an Error with non-empty message', () => {
    expect(getErrorMessage(new Error('Network timeout'), 'Fallback')).toBe(
      'Network timeout',
    )
  })

  it('returns fallback when Error message is empty or whitespace-only', () => {
    expect(getErrorMessage(new Error(''), 'Fallback')).toBe('Fallback')
    expect(getErrorMessage(new Error('   '), 'Fallback')).toBe('Fallback')
  })

  it('returns fallback for non-Error values', () => {
    expect(getErrorMessage('string error', 'Fallback')).toBe('Fallback')
    expect(getErrorMessage(null, 'Fallback')).toBe('Fallback')
    expect(getErrorMessage(undefined, 'Fallback')).toBe('Fallback')
    expect(getErrorMessage({ message: 'object error' }, 'Fallback')).toBe(
      'Fallback',
    )
  })
})
