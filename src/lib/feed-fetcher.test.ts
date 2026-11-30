import { describe, expect, it, vi } from 'vitest'
import { FeedParseError } from './feed-parser'
import { FeedFetchError, fetchAndParseFeed } from './feed-fetcher'
import { FeedUrlError } from './ssrf'

describe('fetchAndParseFeed', () => {
  it('fetches XML via injected fetch seam and returns normalized feed and articles', async () => {
    const rssXml = `<?xml version="1.0"?>
<rss version="2.0">
  <channel>
    <title>Mocked Feed</title>
    <link>https://example.com</link>
    <item>
      <guid>item-1</guid>
      <title>Hello World</title>
      <description><![CDATA[<p>Hi</p><script>alert(1)</script>]]></description>
    </item>
  </channel>
</rss>`

    const mockFetch = vi.fn(async () => new Response(rssXml, { status: 200 }))

    const result = await fetchAndParseFeed('https://example.com/feed.xml', {
      fetch: mockFetch,
    })

    expect(mockFetch).toHaveBeenCalledTimes(1)
    expect(result.title).toBe('Mocked Feed')
    expect(result.articles).toHaveLength(1)
    expect(result.articles[0].externalId).toBe('item-1')
    expect(result.articles[0].contentHtml).toBe('<p>Hi</p>')
  })

  it('rejects SSRF URLs before calling fetch', async () => {
    const mockFetch = vi.fn()

    await expect(
      fetchAndParseFeed('http://127.0.0.1:8080/feed.xml', { fetch: mockFetch }),
    ).rejects.toThrow(FeedUrlError)

    await expect(
      fetchAndParseFeed('http://169.254.169.254/latest/meta-data/', {
        fetch: mockFetch,
      }),
    ).rejects.toThrow(FeedUrlError)

    expect(mockFetch).not.toHaveBeenCalled()
  })

  it('rejects responses redirected to an unsafe private URL', async () => {
    const response = new Response('<rss/>', { status: 200 })
    Object.defineProperty(response, 'url', {
      value: 'http://10.0.0.5/internal.xml',
    })
    const mockFetch = vi.fn(async () => response)

    await expect(
      fetchAndParseFeed('https://example.com/redirect', { fetch: mockFetch }),
    ).rejects.toThrow(FeedUrlError)
  })

  it('throws FeedFetchError on HTTP error status', async () => {
    const mockFetch = vi.fn(
      async () => new Response('Not Found', { status: 404, statusText: 'Not Found' }),
    )

    await expect(
      fetchAndParseFeed('https://example.com/missing.xml', { fetch: mockFetch }),
    ).rejects.toThrow(FeedFetchError)
  })

  it('throws FeedParseError when fetched response has malformed XML', async () => {
    const mockFetch = vi.fn(
      async () => new Response('<rss><channel><broken></rss>', { status: 200 }),
    )

    await expect(
      fetchAndParseFeed('https://example.com/bad.xml', { fetch: mockFetch }),
    ).rejects.toThrow(FeedParseError)
  })

  it('sends a User-Agent header so CDN/WAF endpoints do not reject default runtime requests with 403', async () => {
    const rssXml = `<?xml version="1.0"?><rss version="2.0"><channel><title>CNN Tech</title></channel></rss>`
    const mockFetch = vi.fn(
      async (_input: string | URL | Request, init?: RequestInit) => {
        const headers = new Headers(init?.headers)
        if (!headers.get('user-agent')) {
          return new Response('Attention Required! | Cloudflare', {
            status: 403,
            statusText: 'Forbidden',
          })
        }
        return new Response(rssXml, { status: 200 })
      },
    )

    const result = await fetchAndParseFeed(
      'https://www.cnnindonesia.com/teknologi/rss',
      { fetch: mockFetch },
    )

    expect(result.title).toBe('CNN Tech')
    const [, init] = mockFetch.mock.calls[0]
    const headers = new Headers(init?.headers)
    expect(headers.get('user-agent')).toBeTruthy()
    expect(headers.get('user-agent')).not.toBe('node')
  })
})
