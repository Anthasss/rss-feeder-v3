/**
 * Extracts a non-empty message from an unknown `error` value, or returns
 * `fallback` when `error` is not an `Error` with a non-whitespace message.
 */
export function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message
  }
  return fallback
}
