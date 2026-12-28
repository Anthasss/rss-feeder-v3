const GMT8_OFFSET_MS = 8 * 60 * 60 * 1000
const MS_PER_DAY = 24 * 60 * 60 * 1000
const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

/**
 * Formats a `Date` or ISO date string into `YYYY-MM-DD HH:mm GMT+8` using a
 * fixed `+08:00` offset, returning `fallback` when the input is empty or invalid.
 */
export function formatGmt8Timestamp(
  value: Date | string | null | undefined,
  fallback = '—',
): string {
  if (value === null || value === undefined) {
    return fallback
  }
  if (typeof value === 'string' && value.trim().length === 0) {
    return fallback
  }

  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) {
    return fallback
  }

  const shifted = new Date(date.getTime() + GMT8_OFFSET_MS)
  const year = shifted.getUTCFullYear()
  const month = pad2(shifted.getUTCMonth() + 1)
  const day = pad2(shifted.getUTCDate())
  const hours = pad2(shifted.getUTCHours())
  const minutes = pad2(shifted.getUTCMinutes())

  return `${year}-${month}-${day} ${hours}:${minutes} GMT+8`
}

function gmt8CalendarDay(date: Date): number {
  return Math.floor((date.getTime() + GMT8_OFFSET_MS) / MS_PER_DAY)
}

/**
 * Formats how many GMT+8 calendar days ago a `Date` or ISO string occurred:
 * `Today`, `Yesterday`, `${days} days ago` up to 30 days, or
 * `last used 30+ days ago` beyond that.
 */
export function formatDaysAgo(
  value: Date | string | null | undefined,
  now: Date = new Date(),
  fallback = '—',
): string {
  if (value === null || value === undefined) {
    return fallback
  }
  if (typeof value === 'string' && value.trim().length === 0) {
    return fallback
  }

  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime()) || Number.isNaN(now.getTime())) {
    return fallback
  }

  const days = gmt8CalendarDay(now) - gmt8CalendarDay(date)
  if (days <= 0) {
    return 'Today'
  }
  if (days === 1) {
    return 'Yesterday'
  }
  if (days <= 30) {
    return `${days} days ago`
  }
  return 'last used 30+ days ago'
}

/**
 * Parses a filter date boundary. Date-only `YYYY-MM-DD` strings are
 * interpreted as `GMT+8` calendar day boundaries (`T00:00:00.000+08:00` for
 * `from`, `T23:59:59.999+08:00` for `to`), while full ISO-8601 timestamps with
 * explicit offsets are preserved as-is.
 */
export function parseGmt8DateBoundary(
  value: Date | string | null | undefined,
  bound: 'from' | 'to',
): Date | undefined {
  if (value === undefined || value === null) {
    return undefined
  }
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      throw new Error(`Invalid "${bound}" date.`)
    }
    return value
  }
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (trimmed.length === 0) {
      return undefined
    }
    const isoInput = DATE_ONLY_PATTERN.test(trimmed)
      ? bound === 'from'
        ? `${trimmed}T00:00:00.000+08:00`
        : `${trimmed}T23:59:59.999+08:00`
      : trimmed
    const parsed = new Date(isoInput)
    if (Number.isNaN(parsed.getTime())) {
      throw new Error(`Invalid "${bound}" date.`)
    }
    return parsed
  }
  throw new Error(`Invalid "${bound}" date.`)
}

/**
 * Formats a duration in milliseconds as `'—'` when nullish, `${ms} ms` under
 * one second, or seconds with the requested decimal precision (`1` or `2`).
 */
export function formatDuration(
  durationMs: number | null | undefined,
  decimals: 1 | 2 = 2,
): string {
  if (durationMs === null || durationMs === undefined) {
    return '—'
  }
  if (durationMs < 1000) {
    return `${durationMs} ms`
  }
  return `${(durationMs / 1000).toFixed(decimals)} s`
}
