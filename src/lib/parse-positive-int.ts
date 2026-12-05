/**
 * Parses a positive integer from a string filter value, returning `undefined`
 * when the string is empty, non-numeric, or not strictly positive.
 */
export function parsePositiveInt(value: string): number | undefined {
  if (!value) return undefined
  const parsed = Number.parseInt(value, 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined
}
