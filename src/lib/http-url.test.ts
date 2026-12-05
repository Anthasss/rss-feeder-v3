import { describe, expect, it } from 'vitest'
import { toSafeHttpUrl, validateHttpUrl } from './http-url'

describe('toSafeHttpUrl', () => {
  it('returns normalized URL string for valid http and https URLs', () => {
    expect(toSafeHttpUrl('http://example.com/feed.xml')).toBe(
      'http://example.com/feed.xml',
    )
    expect(toSafeHttpUrl('https://example.com/path?a=1#hash')).toBe(
      'https://example.com/path?a=1#hash',
    )
    expect(toSafeHttpUrl('  https://example.com  ')).toBe(
      'https://example.com/',
    )
  })

  it('returns null for non-http(s) schemes', () => {
    expect(toSafeHttpUrl('javascript:alert(1)')).toBeNull()
    expect(toSafeHttpUrl('data:text/html,<script>alert(1)</script>')).toBeNull()
    expect(toSafeHttpUrl('ftp://example.com/file')).toBeNull()
    expect(toSafeHttpUrl('file:///etc/passwd')).toBeNull()
  })

  it('returns null for empty, nullish, or malformed URLs', () => {
    expect(toSafeHttpUrl(null)).toBeNull()
    expect(toSafeHttpUrl(undefined)).toBeNull()
    expect(toSafeHttpUrl('')).toBeNull()
    expect(toSafeHttpUrl('   ')).toBeNull()
    expect(toSafeHttpUrl('not a url')).toBeNull()
  })
})

describe('validateHttpUrl', () => {
  it('returns null for valid http and https URLs', () => {
    expect(validateHttpUrl('http://example.com/rss')).toBeNull()
    expect(validateHttpUrl('https://example.com/atom.xml')).toBeNull()
    expect(validateHttpUrl('  https://example.com/feed  ')).toBeNull()
  })

  it('returns validation error message for empty, malformed, or non-http(s) URLs', () => {
    const expectedError = 'Please enter a valid http:// or https:// URL.'
    expect(validateHttpUrl('')).toBe(expectedError)
    expect(validateHttpUrl('   ')).toBe(expectedError)
    expect(validateHttpUrl('not-a-url')).toBe(expectedError)
    expect(validateHttpUrl('ftp://example.com/feed')).toBe(expectedError)
    expect(validateHttpUrl('javascript:alert(1)')).toBe(expectedError)
  })
})
