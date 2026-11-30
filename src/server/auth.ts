import { createMiddleware, createServerFn } from '@tanstack/react-start'
import {
  deleteCookie,
  getCookie,
  setCookie,
} from '@tanstack/react-start/server'
import {
  assertAuthenticated,
  getAuthStatus,
  performLogin,
  performLogout,
  type LoginResult,
  type SessionCookieStore,
} from './auth-core'

export type { LoginResult }

function getRequestCookieStore(): SessionCookieStore {
  return {
    getCookie: (name) => getCookie(name),
    setCookie: (name, value, options) => setCookie(name, value, options),
    deleteCookie: (name, options) => deleteCookie(name, options),
  }
}

export const authMiddleware = createMiddleware({ type: 'function' }).server(
  async ({ next }) => {
    assertAuthenticated(getRequestCookieStore())
    return next()
  },
)

export const getSessionFn = createServerFn({ method: 'GET' }).handler(
  async () => {
    return getAuthStatus(getRequestCookieStore())
  },
)

export const loginFn = createServerFn({ method: 'POST' })
  .validator((data: { password: string }) => {
    if (!data || typeof data.password !== 'string') {
      throw new Error('Password must be a string.')
    }
    return { password: data.password }
  })
  .handler(async ({ data }) => {
    return performLogin(data.password, getRequestCookieStore())
  })

export const logoutFn = createServerFn({ method: 'POST' }).handler(async () => {
  return performLogout(getRequestCookieStore())
})
