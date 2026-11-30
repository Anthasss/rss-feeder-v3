import { type ParsedFeed, parseFeedXml } from './feed-parser'
import { assertSafeFeedUrl } from './ssrf'

export type FetchLike = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>

export class FeedFetchError extends Error {
  readonly status?: number

  constructor(message: string, status?: number) {
    super(message)
    this.name = 'FeedFetchError'
    this.status = status
  }
}

export interface FetchFeedOptions {
  fetch?: FetchLike
  timeoutMs?: number
  signal?: AbortSignal
}

const DEFAULT_TIMEOUT_MS = 8000
const FEED_ACCEPT_HEADER =
  'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8'
const FEED_USER_AGENT = 'Mozilla/5.0 (compatible; RSSFeedCollector/1.0)'

/**
 * Safely fetches an RSS/Atom feed from a public HTTP(S) URL via an injectable
 * `fetch` transport seam, validates against SSRF, and parses the XML.
 */
export async function fetchAndParseFeed(
  rawUrl: string,
  options: FetchFeedOptions = {},
): Promise<ParsedFeed> {
  const safeUrl = assertSafeFeedUrl(rawUrl)
  const transport = options.fetch ?? globalThis.fetch
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS

  const timeoutSignal = AbortSignal.timeout(timeoutMs)
  const signal = options.signal
    ? AbortSignal.any([options.signal, timeoutSignal])
    : timeoutSignal

  let response: Response
  try {
    response = await transport(safeUrl.href, {
      method: 'GET',
      headers: {
        Accept: FEED_ACCEPT_HEADER,
        'User-Agent': FEED_USER_AGENT,
      },
      redirect: 'follow',
      signal,
    })
  } catch (error) {
    if (error instanceof Error && error.name === 'TimeoutError') {
      throw new FeedFetchError(`Feed request timed out after ${timeoutMs}ms`)
    }
    throw new FeedFetchError(
      error instanceof Error ? error.message : 'Failed to fetch feed',
    )
  }

  if (response.url) {
    assertSafeFeedUrl(response.url)
  }

  if (!response.ok) {
    throw new FeedFetchError(
      `Feed request failed with HTTP ${response.status} ${response.statusText}`.trim(),
      response.status,
    )
  }

  const xml = await response.text()
  return parseFeedXml(xml, safeUrl.href)
}
