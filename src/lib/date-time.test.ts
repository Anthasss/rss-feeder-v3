import { describe, expect, it } from 'vitest'
import {
  formatDaysAgo,
  formatDuration,
  formatGmt8Timestamp,
  parseGmt8DateBoundary,
} from './date-time'

describe('formatGmt8Timestamp', () => {
  it('formats a UTC Date in fixed GMT+8', () => {
    expect(formatGmt8Timestamp(new Date('2026-03-15T12:00:00.000Z'))).toBe(
      '2026-03-15 20:00 GMT+8',
    )
  })

  it('rolls over calendar day when UTC time + 8h crosses midnight', () => {
    expect(formatGmt8Timestamp('2026-03-15T20:30:00.000Z')).toBe(
      '2026-03-16 04:30 GMT+8',
    )
  })

  it('preserves explicit offsets when converting to GMT+8', () => {
    expect(formatGmt8Timestamp('2026-03-15T20:30:00+08:00')).toBe(
      '2026-03-15 20:30 GMT+8',
    )
    expect(formatGmt8Timestamp('2026-03-15T10:00:00-05:00')).toBe(
      '2026-03-15 23:00 GMT+8',
    )
  })

  it('returns the provided fallback for null, undefined, empty, or invalid inputs', () => {
    expect(formatGmt8Timestamp(null)).toBe('—')
    expect(formatGmt8Timestamp(undefined, 'Never')).toBe('Never')
    expect(formatGmt8Timestamp('', 'Unknown date')).toBe('Unknown date')
    expect(formatGmt8Timestamp('   ', 'Never')).toBe('Never')
    expect(formatGmt8Timestamp('not-a-date', 'Unknown date')).toBe(
      'Unknown date',
    )
    expect(formatGmt8Timestamp(new Date('invalid'), 'Never')).toBe('Never')
  })
})

describe('formatDaysAgo', () => {
  const now = new Date('2026-03-22T00:00:00.000Z') // 2026-03-22 08:00 GMT+8

  it('uses GMT+8 calendar day boundaries', () => {
    expect(
      formatDaysAgo(new Date('2026-03-21T15:59:59.999Z'), now),
    ).toBe('Yesterday') // 2026-03-21 23:59 GMT+8
    expect(
      formatDaysAgo(new Date('2026-03-21T16:00:00.000Z'), now),
    ).toBe('Today') // 2026-03-22 00:00 GMT+8
    expect(
      formatDaysAgo(new Date('2026-03-22T00:00:00.000Z'), now),
    ).toBe('Today')
  })

  it('formats Today, Yesterday, and 2 through 30 days ago', () => {
    expect(formatDaysAgo('2026-03-24T01:00:00.000Z', now)).toBe('Today')
    expect(formatDaysAgo('2026-03-21T01:00:00.000Z', now)).toBe('Yesterday')
    expect(formatDaysAgo('2026-03-20T01:00:00.000Z', now)).toBe('2 days ago')
    expect(formatDaysAgo('2026-02-20T01:00:00.000Z', now)).toBe('30 days ago')
  })

  it('caps anything older than 30 days at 30+ days ago', () => {
    expect(formatDaysAgo('2026-02-19T01:00:00.000Z', now)).toBe(
      'last used 30+ days ago',
    )
    expect(formatDaysAgo('2020-01-01T00:00:00.000Z', now)).toBe(
      'last used 30+ days ago',
    )
  })

  it('returns the provided fallback for null, undefined, empty, or invalid inputs', () => {
    expect(formatDaysAgo(null, now)).toBe('—')
    expect(formatDaysAgo(undefined, now, 'Never')).toBe('Never')
    expect(formatDaysAgo('', now, 'Unknown date')).toBe('Unknown date')
    expect(formatDaysAgo('   ', now)).toBe('—')
    expect(formatDaysAgo('not-a-date', now)).toBe('—')
    expect(formatDaysAgo(new Date('invalid'), now)).toBe('—')
  })
})

describe('parseGmt8DateBoundary', () => {
  it('returns undefined for empty or nullish inputs', () => {
    expect(parseGmt8DateBoundary(undefined, 'from')).toBeUndefined()
    expect(parseGmt8DateBoundary(null, 'to')).toBeUndefined()
    expect(parseGmt8DateBoundary('', 'from')).toBeUndefined()
    expect(parseGmt8DateBoundary('   ', 'to')).toBeUndefined()
  })

  it('parses YYYY-MM-DD date-only strings as GMT+8 day boundaries', () => {
    const from = parseGmt8DateBoundary('2026-03-15', 'from')
    const to = parseGmt8DateBoundary('2026-03-15', 'to')

    expect(from?.toISOString()).toBe('2026-03-14T16:00:00.000Z')
    expect(to?.toISOString()).toBe('2026-03-15T15:59:59.999Z')
  })

  it('preserves full ISO-8601 timestamps with explicit offsets', () => {
    const utcFrom = parseGmt8DateBoundary('2026-03-15T00:00:00.000Z', 'from')
    const offsetTo = parseGmt8DateBoundary('2026-03-15T12:30:00+02:00', 'to')

    expect(utcFrom?.toISOString()).toBe('2026-03-15T00:00:00.000Z')
    expect(offsetTo?.toISOString()).toBe('2026-03-15T10:30:00.000Z')
  })

  it('returns valid Date instances unchanged and throws on invalid dates', () => {
    const valid = new Date('2026-03-15T08:00:00.000Z')
    expect(parseGmt8DateBoundary(valid, 'from')).toBe(valid)

    expect(() =>
      parseGmt8DateBoundary(new Date('invalid'), 'from'),
    ).toThrow()
    expect(() => parseGmt8DateBoundary('not-a-date', 'to')).toThrow()
  })
})

describe('formatDuration', () => {
  it('returns em-dash for null or undefined durations', () => {
    expect(formatDuration(null)).toBe('—')
    expect(formatDuration(undefined)).toBe('—')
  })

  it('formats sub-second durations in milliseconds', () => {
    expect(formatDuration(0)).toBe('0 ms')
    expect(formatDuration(450)).toBe('450 ms')
    expect(formatDuration(999)).toBe('999 ms')
  })

  it('formats durations >= 1000 ms in seconds with 2 decimals by default', () => {
    expect(formatDuration(1000)).toBe('1.00 s')
    expect(formatDuration(1523)).toBe('1.52 s')
    expect(formatDuration(12345)).toBe('12.35 s')
  })

  it('supports 1-decimal precision when requested', () => {
    expect(formatDuration(1000, 1)).toBe('1.0 s')
    expect(formatDuration(1523, 1)).toBe('1.5 s')
    expect(formatDuration(12360, 1)).toBe('12.4 s')
  })
})
