import { describe, expect, it } from 'vitest'
import {
  createSessionToken,
  verifyPassword,
  verifySessionToken,
} from './session'

describe('session token signing and verification', () => {
  const secret = 'test-session-secret'

  it('signs and verifies a valid session token', () => {
    const now = 1_700_000_000_000
    const token = createSessionToken(secret, { now, ttlMs: 60_000 })

    expect(typeof token).toBe('string')
    expect(token.split('.')).toHaveLength(2)
    expect(verifySessionToken(token, secret, now + 10_000)).toBe(true)
  })

  it('rejects a tampered token payload or signature', () => {
    const now = 1_700_000_000_000
    const token = createSessionToken(secret, { now, ttlMs: 60_000 })
    const [payload, signature] = token.split('.')

    const tamperedPayload = `${payload.slice(0, -1)}${payload.endsWith('a') ? 'b' : 'a'}`
    const tamperedSig = `${signature.slice(0, -1)}${signature.endsWith('a') ? 'b' : 'a'}`

    expect(verifySessionToken(`${tamperedPayload}.${signature}`, secret, now)).toBe(
      false,
    )
    expect(verifySessionToken(`${payload}.${tamperedSig}`, secret, now)).toBe(
      false,
    )
    expect(verifySessionToken(token, 'wrong-secret', now)).toBe(false)
    expect(verifySessionToken('not-a-valid-token', secret, now)).toBe(false)
    expect(verifySessionToken('', secret, now)).toBe(false)
  })

  it('rejects an expired session token', () => {
    const now = 1_700_000_000_000
    const token = createSessionToken(secret, { now, ttlMs: 1_000 })

    expect(verifySessionToken(token, secret, now + 999)).toBe(true)
    expect(verifySessionToken(token, secret, now + 1_000)).toBe(false)
  })
})

describe('verifyPassword', () => {
  it('accepts matching password and rejects mismatched or empty passwords', () => {
    expect(verifyPassword('sretomorozsk', 'sretomorozsk')).toBe(true)
    expect(verifyPassword('wrong-password', 'sretomorozsk')).toBe(false)
    expect(verifyPassword('', 'sretomorozsk')).toBe(false)
    expect(verifyPassword('sretomorozsk1', 'sretomorozsk')).toBe(false)
  })
})
