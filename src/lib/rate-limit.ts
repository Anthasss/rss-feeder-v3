function matchesUpstreamError(
  error: unknown,
  statusCode: number,
  keywords: readonly string[],
): boolean {
  if (!error) return false
  if (
    typeof error === 'object' &&
    'status' in error &&
    (error as { status?: unknown }).status === statusCode
  ) {
    return true
  }
  const message =
    error instanceof Error ? error.message : typeof error === 'string' ? error : ''
  return keywords.some((keyword) => message.includes(keyword))
}

/**
 * Checks whether an error represents an upstream 429 / RESOURCE_EXHAUSTED rate limit.
 */
export function isRateLimitError(error: unknown): boolean {
  return matchesUpstreamError(error, 429, ['429', 'RESOURCE_EXHAUSTED'])
}

/**
 * Checks whether an error represents an upstream 503 / UNAVAILABLE service overload.
 */
export function isServiceUnavailableError(error: unknown): boolean {
  return matchesUpstreamError(error, 503, ['503', 'UNAVAILABLE'])
}
