import { createHash, createHmac, timingSafeEqual } from 'node:crypto'

export const SESSION_COOKIE_NAME = 'rss_collector_session'
export const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7 // 7 days
const DEFAULT_APP_PASSWORD = 'sretomorozsk'

export function getAppPassword(env: Record<string, string | undefined> = process.env): string {
  return env.APP_PASSWORD || DEFAULT_APP_PASSWORD
}

export function getSessionSecret(env: Record<string, string | undefined> = process.env): string {
  if (env.SESSION_SECRET) {
    return env.SESSION_SECRET
  }
  return createHash('sha256')
    .update(`rss-collector-session:${getAppPassword(env)}`)
    .digest('hex')
}

export function getSessionCookieOptions(isProd = process.env.NODE_ENV === 'production') {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
    secure: isProd,
  }
}

interface SessionPayload {
  iat: number
  exp: number
}

function signPayload(encodedPayload: string, secret: string): string {
  return createHmac('sha256', secret).update(encodedPayload).digest('base64url')
}

export function createSessionToken(
  secret: string,
  options?: { now?: number; ttlMs?: number },
): string {
  const now = options?.now ?? Date.now()
  const ttlMs = options?.ttlMs ?? SESSION_TTL_MS
  const payload: SessionPayload = {
    iat: now,
    exp: now + ttlMs,
  }
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const signature = signPayload(encodedPayload, secret)
  return `${encodedPayload}.${signature}`
}

export function verifySessionToken(
  token: string,
  secret: string,
  now = Date.now(),
): boolean {
  if (!token || !secret) {
    return false
  }

  const parts = token.split('.')
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return false
  }

  const [encodedPayload, signature] = parts
  const expectedSignature = signPayload(encodedPayload, secret)

  const sigBuffer = Buffer.from(signature, 'utf8')
  const expectedBuffer = Buffer.from(expectedSignature, 'utf8')
  if (sigBuffer.length !== expectedBuffer.length) {
    return false
  }

  if (!timingSafeEqual(sigBuffer, expectedBuffer)) {
    return false
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8'),
    ) as Partial<SessionPayload>

    if (typeof parsed.exp !== 'number' || !Number.isFinite(parsed.exp)) {
      return false
    }

    return now < parsed.exp
  } catch {
    return false
  }
}

export function verifyPassword(input: string, expected = getAppPassword()): boolean {
  if (!input || !expected) {
    return false
  }

  const inputDigest = createHash('sha256').update(input, 'utf8').digest()
  const expectedDigest = createHash('sha256').update(expected, 'utf8').digest()
  return timingSafeEqual(inputDigest, expectedDigest)
}
