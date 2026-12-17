import { describe, expect, it } from 'vitest'
import { verifyBearerSecret } from './bearer-auth'

describe('verifyBearerSecret', () => {
  it('accepts an exact Bearer token match', () => {
    expect(verifyBearerSecret('Bearer super-secret', 'super-secret')).toBe(
      true,
    )
  })

  it('rejects missing, malformed, or mismatched credentials', () => {
    expect(verifyBearerSecret(null, 'super-secret')).toBe(false)
    expect(verifyBearerSecret(undefined, 'super-secret')).toBe(false)
    expect(verifyBearerSecret('', 'super-secret')).toBe(false)
    expect(verifyBearerSecret('Basic super-secret', 'super-secret')).toBe(
      false,
    )
    expect(verifyBearerSecret('Bearer ', 'super-secret')).toBe(false)
    expect(verifyBearerSecret('Bearer wrong-secret', 'super-secret')).toBe(
      false,
    )
    expect(verifyBearerSecret('Bearer super-secret', undefined)).toBe(false)
    expect(verifyBearerSecret('Bearer super-secret', '')).toBe(false)
  })
})
