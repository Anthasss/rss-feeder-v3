import { describe, expect, it } from 'vitest'
import {
  UnauthorizedError,
  assertAuthenticated,
  getAuthStatus,
  performLogin,
  performLogout,
  type SessionCookieStore,
} from './auth-core'
import { SESSION_COOKIE_NAME, verifySessionToken, getSessionSecret } from './session'

function createMemoryCookieStore(
  initial: Record<string, string> = {},
): SessionCookieStore & {
  jar: Map<string, { value: string; options?: Record<string, unknown> }>
  deleted: string[]
} {
  const jar = new Map<string, { value: string; options?: Record<string, unknown> }>()
  for (const [k, v] of Object.entries(initial)) {
    jar.set(k, { value: v })
  }
  const deleted: string[] = []

  return {
    jar,
    deleted,
    getCookie: (name) => jar.get(name)?.value,
    setCookie: (name, value, options) => {
      jar.set(name, { value, options })
    },
    deleteCookie: (name, options) => {
      jar.delete(name)
      deleted.push(name)
      void options
    },
  }
}

describe('auth handlers and session guard', () => {
  it('sets an HMAC-signed HTTP-only session cookie on valid password login', () => {
    const store = createMemoryCookieStore()

    const result = performLogin('sretomorozsk', store)

    expect(result).toEqual({ ok: true })
    const entry = store.jar.get(SESSION_COOKIE_NAME)
    expect(entry).toBeDefined()
    expect(entry?.options).toMatchObject({
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
    })
    expect(verifySessionToken(entry!.value, getSessionSecret())).toBe(true)
  })

  it('rejects an incorrect password without setting a session cookie', () => {
    const store = createMemoryCookieStore()

    const result = performLogin('wrong-password', store)

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toMatch(/invalid/i)
    }
    expect(store.jar.has(SESSION_COOKIE_NAME)).toBe(false)
  })

  it('rejects an empty password without setting a session cookie', () => {
    const store = createMemoryCookieStore()

    const result = performLogin('   ', store)

    expect(result.ok).toBe(false)
    expect(store.jar.has(SESSION_COOKIE_NAME)).toBe(false)
  })

  it('clears the session cookie on logout', () => {
    const store = createMemoryCookieStore()
    performLogin('sretomorozsk', store)
    expect(getAuthStatus(store)).toEqual({ authenticated: true })

    performLogout(store)

    expect(store.deleted).toContain(SESSION_COOKIE_NAME)
    expect(getAuthStatus(store)).toEqual({ authenticated: false })
  })

  it('rejects unauthenticated access via assertAuthenticated', () => {
    const emptyStore = createMemoryCookieStore()
    expect(() => assertAuthenticated(emptyStore)).toThrow(UnauthorizedError)

    const tamperedStore = createMemoryCookieStore({
      [SESSION_COOKIE_NAME]: 'tampered.token',
    })
    expect(() => assertAuthenticated(tamperedStore)).toThrow(UnauthorizedError)

    const validStore = createMemoryCookieStore()
    performLogin('sretomorozsk', validStore)
    expect(() => assertAuthenticated(validStore)).not.toThrow()
  })
})
