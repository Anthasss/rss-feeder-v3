import { and, asc, eq, gte, ilike, lte, or, sql, type SQL } from 'drizzle-orm'
import { articles, getDb, saran } from '@/db'
import {
  ArticleValidationError,
  normalizeArticleQuery,
  type ArticleSortField,
} from './articles-core'
import {
  getAuthStatus,
  UnauthorizedError,
  type SessionCookieStore,
} from './auth-core'

export interface SaranExportRow {
  article_url: string
  masalah: string
  saran: string
  bukti_kutipan: string
  persona: string
}

export interface SaranExportQuery {
  query?: string
  feedId?: number
  from?: Date
  to?: Date
  sortBy: ArticleSortField
}

export interface SaranExportRepository {
  listSaranForExport: (query: SaranExportQuery) => Promise<SaranExportRow[]>
}

export interface SaranExportDeps {
  repo?: SaranExportRepository
}

const CSV_HEADERS = [
  'article_url',
  'masalah',
  'saran',
  'bukti_kutipan',
  'persona',
] as const

function parseCookieHeader(header: string | null): Map<string, string> {
  const jar = new Map<string, string>()
  if (!header) return jar

  for (const part of header.split(';')) {
    const trimmed = part.trim()
    if (!trimmed) continue
    const eqIndex = trimmed.indexOf('=')
    if (eqIndex <= 0) continue
    const name = trimmed.slice(0, eqIndex).trim()
    const rawValue = trimmed.slice(eqIndex + 1).trim()
    try {
      jar.set(name, decodeURIComponent(rawValue))
    } catch {
      jar.set(name, rawValue)
    }
  }
  return jar
}

function createRequestCookieStore(request: Request): SessionCookieStore {
  const jar = parseCookieHeader(request.headers.get('cookie'))
  return {
    getCookie: (name) => jar.get(name),
    setCookie: () => {},
    deleteCookie: () => {},
  }
}

function escapeCsvField(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

export function formatSaranCsv(rows: SaranExportRow[]): string {
  const lines = [
    CSV_HEADERS.join(','),
    ...rows.map((row) =>
      [
        row.article_url,
        row.masalah,
        row.saran,
        row.bukti_kutipan,
        row.persona,
      ]
        .map(escapeCsvField)
        .join(','),
    ),
  ]
  return `${lines.join('\r\n')}\r\n`
}

export function formatSaranJsonl(rows: SaranExportRow[]): string {
  if (rows.length === 0) return ''
  return `${rows
    .map((row) =>
      JSON.stringify({
        article_url: row.article_url,
        masalah: row.masalah,
        saran: row.saran,
        bukti_kutipan: row.bukti_kutipan,
        persona: row.persona,
      }),
    )
    .join('\n')}\n`
}

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`)
}

export function createDrizzleSaranExportRepository(
  db = getDb(),
): SaranExportRepository {
  return {
    async listSaranForExport(query) {
      const conditions: SQL[] = []

      if (query.feedId !== undefined) {
        conditions.push(eq(articles.feedId, query.feedId))
      }

      if (query.query !== undefined) {
        const pattern = `%${escapeLikePattern(query.query)}%`
        const searchCondition = or(
          ilike(articles.title, pattern),
          ilike(articles.contentText, pattern),
          ilike(articles.author, pattern),
        )
        if (searchCondition) {
          conditions.push(searchCondition)
        }
      }

      const dateColumn: SQL<Date> =
        query.sortBy === 'collectedAt'
          ? sql<Date>`${articles.collectedAt}`
          : sql<Date>`COALESCE(${articles.publishedAt}, ${articles.collectedAt})`

      if (query.from !== undefined) {
        conditions.push(gte(dateColumn, query.from))
      }

      if (query.to !== undefined) {
        conditions.push(lte(dateColumn, query.to))
      }

      const whereClause = conditions.length > 0 ? and(...conditions) : undefined

      const rows = await db
        .select({
          articleUrl: articles.url,
          masalah: saran.masalah,
          saran: saran.saran,
          buktiKutipan: saran.buktiKutipan,
          persona: saran.persona,
        })
        .from(saran)
        .innerJoin(articles, eq(saran.articleId, articles.id))
        .where(whereClause)
        .orderBy(asc(saran.id))

      return rows.map((row) => ({
        article_url: row.articleUrl ?? '',
        masalah: row.masalah,
        saran: row.saran,
        bukti_kutipan: row.buktiKutipan,
        persona: row.persona,
      }))
    },
  }
}

function parseSaranExportParams(searchParams: URLSearchParams): {
  format: 'csv' | 'jsonl'
  query: SaranExportQuery
} {
  const format = searchParams.get('format')
  if (format !== 'csv' && format !== 'jsonl') {
    throw new ArticleValidationError('format must be "csv" or "jsonl".')
  }

  const rawFeedId = searchParams.get('feedId')
  const feedId =
    rawFeedId !== null && rawFeedId.trim() !== ''
      ? /^\d+$/.test(rawFeedId.trim())
        ? Number(rawFeedId.trim())
        : Number.NaN
      : undefined

  const rawSortBy = searchParams.get('sortBy')
  const sortBy =
    rawSortBy !== null && rawSortBy.trim() !== ''
      ? (rawSortBy.trim() as ArticleSortField)
      : undefined

  const normalized = normalizeArticleQuery({
    query: searchParams.get('query') ?? undefined,
    feedId,
    from: searchParams.get('from') ?? undefined,
    to: searchParams.get('to') ?? undefined,
    sortBy,
  })

  const query: SaranExportQuery = {
    sortBy: normalized.sortBy,
    ...(normalized.query !== undefined ? { query: normalized.query } : {}),
    ...(normalized.feedId !== undefined ? { feedId: normalized.feedId } : {}),
    ...(normalized.from !== undefined ? { from: normalized.from } : {}),
    ...(normalized.to !== undefined ? { to: normalized.to } : {}),
  }

  return { format, query }
}

export async function handleSaranExportRequest(
  request: Request,
  deps: SaranExportDeps = {},
): Promise<Response> {
  const auth = getAuthStatus(createRequestCookieStore(request))
  if (!auth.authenticated) {
    const error = new UnauthorizedError()
    return Response.json({ error: error.message }, { status: 401 })
  }

  let parsed: { format: 'csv' | 'jsonl'; query: SaranExportQuery }
  try {
    const url = new URL(request.url)
    parsed = parseSaranExportParams(url.searchParams)
  } catch (error) {
    if (error instanceof ArticleValidationError) {
      return Response.json({ error: error.message }, { status: 400 })
    }
    throw error
  }

  const repo = deps.repo ?? createDrizzleSaranExportRepository()
  const rows = await repo.listSaranForExport(parsed.query)

  if (parsed.format === 'jsonl') {
    return new Response(formatSaranJsonl(rows), {
      status: 200,
      headers: {
        'content-type': 'application/x-ndjson; charset=utf-8',
        'content-disposition': 'attachment; filename="saran-dataset.jsonl"',
      },
    })
  }

  return new Response(formatSaranCsv(rows), {
    status: 200,
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': 'attachment; filename="saran-dataset.csv"',
    },
  })
}
