import { describe, expect, it } from 'vitest'
import { parsePositiveInt } from './parse-positive-int'

describe('parsePositiveInt', () => {
  it('parses positive integer strings', () => {
    expect(parsePositiveInt('1')).toBe(1)
    expect(parsePositiveInt('42')).toBe(42)
  })

  it('returns undefined for empty, non-numeric, zero, or negative strings', () => {
    expect(parsePositiveInt('')).toBeUndefined()
    expect(parsePositiveInt('abc')).toBeUndefined()
    expect(parsePositiveInt('0')).toBeUndefined()
    expect(parsePositiveInt('-5')).toBeUndefined()
  })
})
