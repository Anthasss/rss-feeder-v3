import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  getSessionCookieOptions,
  getSessionSecret,
  verifyPassword,
  verifySessionToken,
} from './session'

export interface SessionCookieStore {
  getCookie: (name: string) => string | undefined
  setCookie: (
    name: string,
    value: string,
    options?: ReturnType<typeof getSessionCookieOptions>,
  ) => void
  deleteCookie: (name: string, options?: { path?: string }) => void
}

export class UnauthorizedError extends Error {
  readonly status = 401

  constructor(message = 'Unauthorized: valid workspace session required.') {
    super(message)
    this.name = 'UnauthorizedError'
  }
}

export type LoginResult = { ok: true } | { ok: false; error: string }

export function getAuthStatus(cookies: SessionCookieStore): {
  authenticated: boolean
} {
  const token = cookies.getCookie(SESSION_COOKIE_NAME)
  if (!token) {
    return { authenticated: false }
  }
  return {
    authenticated: verifySessionToken(token, getSessionSecret()),
  }
}

export function assertAuthenticated(cookies: SessionCookieStore): void {
  if (!getAuthStatus(cookies).authenticated) {
    throw new UnauthorizedError()
  }
}

export function performLogin(
  password: string,
  cookies: SessionCookieStore,
): LoginResult {
  if (!password.trim()) {
    return { ok: false, error: 'Password is required.' }
  }

  if (!verifyPassword(password)) {
    return { ok: false, error: 'Invalid workspace password.' }
  }

  const token = createSessionToken(getSessionSecret())
  cookies.setCookie(SESSION_COOKIE_NAME, token, getSessionCookieOptions())
  return { ok: true }
}

export function performLogout(cookies: SessionCookieStore): { ok: true } {
  cookies.deleteCookie(SESSION_COOKIE_NAME, { path: '/' })
  return { ok: true }
}
