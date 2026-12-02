import type { FetchLike } from './feed-fetcher'
import { extractPlainText } from './sanitize'
import { assertSafeFeedUrl } from './ssrf'

export const MAX_ARTICLE_INPUT_CHARS = 6000
export const MIN_SCRAPED_TEXT_CHARS = 200
const MIN_PARAGRAPH_CHARS = 40
const DEFAULT_SCRAPE_TIMEOUT_MS = 10000
const SCRAPE_USER_AGENT = 'Mozilla/5.0 (compatible; RSSFeedCollector/1.0)'

export interface ScrapeArticleOptions {
  fetch?: FetchLike
  timeoutMs?: number
  signal?: AbortSignal
}

const NON_CONTENT_TAG_RE =
  /<(script|style|noscript|aside|footer|nav)\b[^>]*>[\s\S]*?<\/\1>/gi
const ARTICLE_TAG_RE = /<article\b[^>]*>([\s\S]*?)<\/article>/i
const PARAGRAPH_TAG_RE = /<p\b[^>]*>([\s\S]*?)<\/p>/gi

function extractArticleParagraphs(html: string): string {
  const cleaned = html.replace(NON_CONTENT_TAG_RE, ' ')
  const articleMatch = ARTICLE_TAG_RE.exec(cleaned)
  const scope = articleMatch?.[1] ?? cleaned

  const paragraphs: string[] = []
  let match: RegExpExecArray | null
  PARAGRAPH_TAG_RE.lastIndex = 0
  while ((match = PARAGRAPH_TAG_RE.exec(scope)) !== null) {
    const plain = extractPlainText(match[1])
    if (plain.length > MIN_PARAGRAPH_CHARS) {
      paragraphs.push(plain)
    }
  }

  return paragraphs.join(' ').replace(/\s+/g, ' ').trim()
}

function capInputText(text: string): string {
  const normalized = text.replace(/\s+/g, ' ').trim()
  if (normalized.length <= MAX_ARTICLE_INPUT_CHARS) {
    return normalized
  }
  return normalized.slice(0, MAX_ARTICLE_INPUT_CHARS)
}

/**
 * Fetches and extracts full article text on the fly from `article.url` with
 * SSRF protection, falling back to `contentText` on error or short scrapes.
 * Never persists full article text to PostgreSQL.
 */
export async function scrapeArticleText(
  article: { url: string | null; contentText: string | null },
  options: ScrapeArticleOptions = {},
): Promise<string> {
  const fallback = capInputText(article.contentText ?? '')
  if (!article.url) {
    return fallback
  }

  let safeUrl: URL
  try {
    safeUrl = assertSafeFeedUrl(article.url)
  } catch {
    return fallback
  }

  const transport = options.fetch ?? globalThis.fetch
  const timeoutMs = options.timeoutMs ?? DEFAULT_SCRAPE_TIMEOUT_MS
  const timeoutSignal = AbortSignal.timeout(timeoutMs)
  const signal = options.signal
    ? AbortSignal.any([options.signal, timeoutSignal])
    : timeoutSignal

  try {
    const response = await transport(safeUrl.href, {
      method: 'GET',
      headers: {
        Accept: 'text/html, application/xhtml+xml;q=0.9, */*;q=0.8',
        'User-Agent': SCRAPE_USER_AGENT,
      },
      redirect: 'follow',
      signal,
    })

    if (response.url) {
      assertSafeFeedUrl(response.url)
    }

    if (!response.ok) {
      return fallback
    }

    const html = await response.text()
    const extracted = extractArticleParagraphs(html)
    if (extracted.length >= MIN_SCRAPED_TEXT_CHARS) {
      return capInputText(extracted)
    }
  } catch {
    return fallback
  }

  return fallback
}
