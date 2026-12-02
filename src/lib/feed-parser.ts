import { createHash } from 'node:crypto'
import { XMLParser, XMLValidator } from 'fast-xml-parser'
import {
  extractExcerpt,
  extractPlainText,
  sanitizeArticleHtml,
} from './sanitize'

export class FeedParseError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'FeedParseError'
  }
}

export interface ParsedArticle {
  externalId: string
  title: string
  url: string | null
  author: string | null
  contentHtml: string | null
  contentText: string | null
  excerpt: string | null
  publishedAt: Date | null
}

export interface ParsedFeed {
  title: string
  description: string | null
  siteUrl: string | null
  articles: ParsedArticle[]
}

export interface ExternalIdInput {
  guid?: string | null
  id?: string | null
  link?: string | null
  title?: string | null
  publishedAt?: Date | string | null
}

const TRACKING_QUERY_PARAMS = new Set([
  'fbclid',
  'gclid',
  'mc_cid',
  'mc_eid',
])

function isTrackingQueryParam(key: string): boolean {
  const lower = key.toLowerCase()
  return lower.startsWith('utm_') || TRACKING_QUERY_PARAMS.has(lower)
}

/**
 * Canonicalizes an article URL for deterministic identity comparison:
 * lowercases scheme/host, strips fragment, strips common tracking params,
 * sorts remaining query params, and trims trailing slashes on non-root paths.
 */
export function canonicalizeArticleUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim()
  if (!trimmed) return ''
  try {
    const parsed = new URL(trimmed)
    parsed.hash = ''
    if (parsed.pathname.length > 1 && parsed.pathname.endsWith('/')) {
      parsed.pathname = parsed.pathname.slice(0, -1)
    }
    const entries = [...parsed.searchParams.entries()]
      .filter(([key]) => !isTrackingQueryParam(key))
      .sort(([a], [b]) => a.localeCompare(b))
    parsed.search = ''
    for (const [key, value] of entries) {
      parsed.searchParams.append(key, value)
    }
    return parsed.href
  } catch {
    return trimmed
  }
}

/**
 * Derives a deterministic externalId for an article in priority order:
 * 1. `<guid>` / `<id>`
 * 2. Canonicalized `<link>`
 * 3. SHA-256 hash of `title|publishedAt`
 */
export function deriveExternalId(input: ExternalIdInput): string {
  const guidOrId = (input.guid ?? input.id ?? '').trim()
  if (guidOrId) return guidOrId

  const link = (input.link ?? '').trim()
  if (link) {
    const canonical = canonicalizeArticleUrl(link)
    if (canonical) return canonical
  }

  const titlePart = (input.title ?? '').trim()
  const publishedIso =
    input.publishedAt instanceof Date
      ? input.publishedAt.toISOString()
      : (input.publishedAt ?? '').trim()

  return createHash('sha256')
    .update(`${titlePart}|${publishedIso}`)
    .digest('hex')
}

type XmlRecord = Record<string, unknown>

function asArray<T>(value: T | T[] | undefined | null): T[] {
  if (value == null) return []
  return Array.isArray(value) ? value : [value]
}

function readText(value: unknown): string | null {
  if (value == null) return null
  if (typeof value === 'string' || typeof value === 'number') {
    const s = String(value).trim()
    return s || null
  }
  if (typeof value === 'object' && '#text' in value) {
    const text = (value as XmlRecord)['#text']
    if (typeof text === 'string' || typeof text === 'number') {
      const s = String(text).trim()
      return s || null
    }
  }
  return null
}

function parseDate(value: unknown): Date | null {
  const raw = readText(value)
  if (!raw) return null
  const date = new Date(raw)
  return Number.isNaN(date.getTime()) ? null : date
}

function normalizeSiteUrl(rawUrl: string | null): string | null {
  if (!rawUrl) return null
  try {
    const parsed = new URL(rawUrl)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href
    }
    return null
  } catch {
    return null
  }
}

function normalizeArticleUrl(rawUrl: string | null): string | null {
  const normalized = normalizeSiteUrl(rawUrl)
  return normalized ? canonicalizeArticleUrl(normalized) : null
}

function extractAtomLink(linkNode: unknown): string | null {
  const links = asArray(linkNode)
  let fallback: string | null = null

  for (const item of links) {
    if (typeof item === 'string') {
      if (!fallback) fallback = item.trim() || null
      continue
    }
    if (item && typeof item === 'object') {
      const rec = item as XmlRecord
      const href = typeof rec['@_href'] === 'string' ? rec['@_href'].trim() : null
      if (!href) continue
      const rel = typeof rec['@_rel'] === 'string' ? rec['@_rel'].trim() : ''
      if (rel === 'alternate' || rel === '') {
        return href
      }
      if (rel !== 'self' && !fallback) {
        fallback = href
      }
    }
  }

  return fallback
}

function extractRssLink(linkNode: unknown): string | null {
  const links = asArray(linkNode)
  for (const item of links) {
    const text = readText(item)
    if (text) return text
  }
  return extractAtomLink(linkNode)
}

function extractAuthor(node: unknown): string | null {
  for (const candidate of asArray(node)) {
    const direct = readText(candidate)
    if (direct) return direct
    if (candidate && typeof candidate === 'object') {
      const name = readText((candidate as XmlRecord).name)
      if (name) return name
    }
  }
  return null
}

function buildArticleContent(rawHtml: string | null): {
  contentHtml: string | null
  contentText: string | null
  excerpt: string | null
} {
  if (!rawHtml) {
    return { contentHtml: null, contentText: null, excerpt: null }
  }
  const sanitized = sanitizeArticleHtml(rawHtml)
  const plain = extractPlainText(sanitized || rawHtml)
  return {
    contentHtml: sanitized || null,
    contentText: plain || null,
    excerpt: plain ? extractExcerpt(plain) : null,
  }
}

function parseRssChannel(channel: XmlRecord, fallbackTitle: string): ParsedFeed {
  const title = readText(channel.title) ?? fallbackTitle
  const description = readText(channel.description)
  const siteUrl = normalizeSiteUrl(extractRssLink(channel.link))

  const articles: ParsedArticle[] = asArray(
    channel.item as XmlRecord | XmlRecord[] | undefined,
  ).map((item) => {
    const guid = readText(item.guid)
    const link = extractRssLink(item.link)
    const articleTitle = readText(item.title) ?? 'Untitled'
    const publishedAt = parseDate(item.pubDate ?? item['dc:date'])
    const author = extractAuthor(item['dc:creator'] ?? item.author)
    const rawBody = readText(item['content:encoded']) ?? readText(item.description)
    const { contentHtml, contentText, excerpt } = buildArticleContent(rawBody)

    return {
      externalId: deriveExternalId({
        guid,
        link,
        title: articleTitle,
        publishedAt,
      }),
      title: articleTitle,
      url: normalizeArticleUrl(link),
      author,
      contentHtml,
      contentText,
      excerpt,
      publishedAt,
    }
  })

  return { title, description, siteUrl, articles }
}

function parseAtomFeed(feedNode: XmlRecord, fallbackTitle: string): ParsedFeed {
  const title = readText(feedNode.title) ?? fallbackTitle
  const description =
    readText(feedNode.subtitle) ?? readText(feedNode.tagline)
  const siteUrl = normalizeSiteUrl(extractAtomLink(feedNode.link))

  const articles: ParsedArticle[] = asArray(
    feedNode.entry as XmlRecord | XmlRecord[] | undefined,
  ).map((entry) => {
    const id = readText(entry.id)
    const link = extractAtomLink(entry.link)
    const articleTitle = readText(entry.title) ?? 'Untitled'
    const publishedAt = parseDate(entry.published ?? entry.updated)
    const author = extractAuthor(entry.author)
    const rawBody = readText(entry.content) ?? readText(entry.summary)
    const { contentHtml, contentText, excerpt } = buildArticleContent(rawBody)

    return {
      externalId: deriveExternalId({
        id,
        link,
        title: articleTitle,
        publishedAt,
      }),
      title: articleTitle,
      url: normalizeArticleUrl(link),
      author,
      contentHtml,
      contentText,
      excerpt,
      publishedAt,
    }
  })

  return { title, description, siteUrl, articles }
}

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  trimValues: true,
  processEntities: true,
})

/**
 * Parses an RSS 2.0 or Atom XML string into normalized Feed metadata and Articles.
 */
export function parseFeedXml(xml: string, feedUrl?: string): ParsedFeed {
  if (!xml || !xml.trim()) {
    throw new FeedParseError('Feed XML response is empty')
  }

  const validation = XMLValidator.validate(xml)
  if (validation !== true) {
    throw new FeedParseError(
      `Malformed feed XML: ${validation.err.msg} (line ${validation.err.line})`,
    )
  }

  const parsed = xmlParser.parse(xml) as XmlRecord
  const fallbackTitle = feedUrl ?? 'Untitled Feed'

  if (parsed.rss && typeof parsed.rss === 'object') {
    const channel = (parsed.rss as XmlRecord).channel
    if (channel && typeof channel === 'object') {
      return parseRssChannel(channel as XmlRecord, fallbackTitle)
    }
  }

  if (parsed.feed && typeof parsed.feed === 'object') {
    return parseAtomFeed(parsed.feed as XmlRecord, fallbackTitle)
  }

  throw new FeedParseError(
    'Unsupported feed format: expected RSS 2.0 (<rss><channel>) or Atom (<feed>)',
  )
}
