/**
 * Checks whether an error represents an upstream 429 / RESOURCE_EXHAUSTED rate limit.
 */
export function isRateLimitError(error: unknown): boolean {
  if (!error) return false
  if (
    typeof error === 'object' &&
    'status' in error &&
    (error as { status?: unknown }).status === 429
  ) {
    return true
  }
  const message =
    error instanceof Error ? error.message : typeof error === 'string' ? error : ''
  return message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
}
