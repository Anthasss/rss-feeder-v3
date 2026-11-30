import { describe, expect, it } from 'vitest'
import { FeedUrlError, assertSafeFeedUrl } from './ssrf'

describe('assertSafeFeedUrl (SSRF guard)', () => {
  it('accepts valid public http and https URLs', () => {
    expect(assertSafeFeedUrl('https://example.com/feed.xml').href).toBe(
      'https://example.com/feed.xml',
    )
    expect(assertSafeFeedUrl('http://blog.example.org/rss?page=1').href).toBe(
      'http://blog.example.org/rss?page=1',
    )
  })

  it('rejects malformed URLs and non-HTTP(S) schemes', () => {
    expect(() => assertSafeFeedUrl('not-a-url')).toThrow(FeedUrlError)
    expect(() => assertSafeFeedUrl('ftp://example.com/feed.xml')).toThrow(
      FeedUrlError,
    )
    expect(() => assertSafeFeedUrl('file:///etc/passwd')).toThrow(FeedUrlError)
    expect(() => assertSafeFeedUrl('javascript:alert(1)')).toThrow(FeedUrlError)
    expect(() => assertSafeFeedUrl('data:text/xml,<rss/>')).toThrow(
      FeedUrlError,
    )
  })

  it('blocks loopback addresses and localhost', () => {
    expect(() => assertSafeFeedUrl('http://localhost/feed.xml')).toThrow(
      FeedUrlError,
    )
    expect(() => assertSafeFeedUrl('http://sub.localhost:3000/rss')).toThrow(
      FeedUrlError,
    )
    expect(() => assertSafeFeedUrl('http://127.0.0.1/feed.xml')).toThrow(
      FeedUrlError,
    )
    expect(() => assertSafeFeedUrl('http://127.0.1.5:8080/feed.xml')).toThrow(
      FeedUrlError,
    )
    expect(() => assertSafeFeedUrl('http://0.0.0.0/feed.xml')).toThrow(
      FeedUrlError,
    )
    expect(() => assertSafeFeedUrl('http://[::1]/feed.xml')).toThrow(
      FeedUrlError,
    )
    expect(() => assertSafeFeedUrl('http://[::ffff:127.0.0.1]/feed')).toThrow(
      FeedUrlError,
    )
  })

  it('blocks link-local and cloud metadata addresses', () => {
    expect(() =>
      assertSafeFeedUrl('http://169.254.169.254/latest/meta-data/'),
    ).toThrow(FeedUrlError)
    expect(() => assertSafeFeedUrl('http://169.254.0.1/feed')).toThrow(
      FeedUrlError,
    )
    expect(() => assertSafeFeedUrl('http://[fe80::1]/feed')).toThrow(
      FeedUrlError,
    )
  })

  it('blocks private RFC1918, CGNAT, and unique-local IPv6 addresses', () => {
    expect(() => assertSafeFeedUrl('http://10.0.0.1/feed')).toThrow(
      FeedUrlError,
    )
    expect(() => assertSafeFeedUrl('http://172.16.0.1/feed')).toThrow(
      FeedUrlError,
    )
    expect(() => assertSafeFeedUrl('http://172.31.255.254/feed')).toThrow(
      FeedUrlError,
    )
    expect(() => assertSafeFeedUrl('http://192.168.1.1/feed')).toThrow(
      FeedUrlError,
    )
    expect(() => assertSafeFeedUrl('http://100.64.0.1/feed')).toThrow(
      FeedUrlError,
    )
    expect(() => assertSafeFeedUrl('http://[fc00::1]/feed')).toThrow(
      FeedUrlError,
    )
    expect(() => assertSafeFeedUrl('http://[fd12:3456:789a::1]/feed')).toThrow(
      FeedUrlError,
    )
  })

  it('allows public IPv4 addresses outside private ranges', () => {
    expect(assertSafeFeedUrl('https://172.32.0.1/feed.xml').hostname).toBe(
      '172.32.0.1',
    )
    expect(assertSafeFeedUrl('https://8.8.8.8/feed.xml').hostname).toBe(
      '8.8.8.8',
    )
  })
})
