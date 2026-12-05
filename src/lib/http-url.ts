const HTTP_URL_ERROR_MESSAGE = 'Please enter a valid http:// or https:// URL.'

/**
 * Normalizes a URL string if it uses `http:` or `https:`, returning `null` for
 * nullish, empty, malformed, or non-HTTP(S) inputs.
 */
export function toSafeHttpUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) {
    return null
  }
  const trimmed = rawUrl.trim()
  if (!trimmed) {
    return null
  }
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString()
    }
    return null
  } catch {
    return null
  }
}

/**
 * Validates that a user-supplied URL uses `http:` or `https:`, returning a
 * user-facing error message when invalid or `null` when valid.
 */
export function validateHttpUrl(rawUrl: string): string | null {
  return toSafeHttpUrl(rawUrl) ? null : HTTP_URL_ERROR_MESSAGE
}
