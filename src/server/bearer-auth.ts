import { createHash, timingSafeEqual } from 'node:crypto'

/**
 * Verifies an HTTP `Authorization: Bearer <secret>` header against the expected
 * secret using SHA-256 digests and `timingSafeEqual`, so the comparison does not
 * leak the secret's length or content through timing.
 */
export function verifyBearerSecret(
  authHeader: string | null | undefined,
  expectedSecret: string | undefined,
): boolean {
  if (!authHeader || !expectedSecret) {
    return false
  }
  if (!authHeader.startsWith('Bearer ')) {
    return false
  }
  const token = authHeader.slice('Bearer '.length)
  if (!token) {
    return false
  }

  const tokenDigest = createHash('sha256').update(token, 'utf8').digest()
  const expectedDigest = createHash('sha256')
    .update(expectedSecret, 'utf8')
    .digest()
  return timingSafeEqual(tokenDigest, expectedDigest)
}
