import { asc, eq } from 'drizzle-orm'
import { articles, getDb, saran } from '@/db'
import {
  ArticleValidationError,
  buildArticleWhereClause,
  normalizeArticleQuery,
  type ArticleSortField,
} from './articles-core'
import {
  getAuthStatus,
  UnauthorizedError,
  type SessionCookieStore,
} from './auth-core'
import {
  buildSaranOrderBy,
  buildSaranWhereClause,
  normalizeSaranListQuery,
  SaranValidationError,
  type SaranSortDirection,
} from './saran-core'

interface SaranExportRow {
  article_url: string
  masalah: string
  saran: string
  bukti_kutipan: string
  persona: string
}

type SaranExportQuery =
  | {
      scope?: undefined
      query?: string
      feedId?: number
      from?: Date
      to?: Date
      sortBy: ArticleSortField
    }
  | {
      scope: 'saran'
      query?: string
      feedId?: number
      persona?: string
      from?: Date
      to?: Date
      sortOrder: SaranSortDirection
    }

interface SaranExportRepository {
  listSaranForExport: (query: SaranExportQuery) => Promise<SaranExportRow[]>
}

interface SaranExportDeps {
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

function formatSaranCsv(rows: SaranExportRow[]): string {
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

function formatSaranJsonl(rows: SaranExportRow[]): string {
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

function createDrizzleSaranExportRepository(
  db = getDb(),
): SaranExportRepository {
  return {
    async listSaranForExport(query) {
      const whereClause =
        query.scope === 'saran'
          ? buildSaranWhereClause(query)
          : buildArticleWhereClause(query)

      const orderByClauses =
        query.scope === 'saran'
          ? buildSaranOrderBy(query.sortOrder)
          : [asc(saran.id)]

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
        .orderBy(...orderByClauses)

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

function parseOptionalPositiveIntParam(raw: string | null): number | undefined {
  if (raw === null || raw.trim() === '') return undefined
  const trimmed = raw.trim()
  return /^\d+$/.test(trimmed) ? Number(trimmed) : Number.NaN
}

function getOptionalTrimmedParam(
  searchParams: URLSearchParams,
  key: string,
): string | undefined {
  const raw = searchParams.get(key)
  if (raw === null) return undefined
  const trimmed = raw.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

function omitUndefined<T extends Record<string, unknown>>(obj: T): T {
  const result: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      result[key] = value
    }
  }
  return result as T
}

function parseExportFormat(searchParams: URLSearchParams): 'csv' | 'jsonl' {
  const format = searchParams.get('format')
  if (format !== 'csv' && format !== 'jsonl') {
    throw new ArticleValidationError('format must be "csv" or "jsonl".')
  }
  return format
}

function parseExportScope(
  searchParams: URLSearchParams,
): 'articles' | 'saran' {
  const rawScope = searchParams.get('scope')
  if (rawScope === null || rawScope === '' || rawScope === 'articles') {
    return 'articles'
  }
  if (rawScope === 'saran') {
    return 'saran'
  }
  throw new SaranValidationError('scope must be "articles" or "saran".')
}

function buildSaranScopeExportQuery(
  searchParams: URLSearchParams,
  feedId: number | undefined,
): SaranExportQuery {
  const sortOrder = getOptionalTrimmedParam(searchParams, 'sortOrder') as
    | SaranSortDirection
    | undefined

  const normalized = normalizeSaranListQuery({
    query: searchParams.get('query') ?? undefined,
    feedId,
    persona: searchParams.get('persona') ?? undefined,
    from: searchParams.get('from') ?? undefined,
    to: searchParams.get('to') ?? undefined,
    sortOrder,
  })

  return omitUndefined({
    scope: 'saran' as const,
    sortOrder: normalized.sortOrder,
    query: normalized.query,
    feedId: normalized.feedId,
    persona: normalized.persona,
    from: normalized.from,
    to: normalized.to,
  })
}

function buildArticlesScopeExportQuery(
  searchParams: URLSearchParams,
  feedId: number | undefined,
): SaranExportQuery {
  const sortBy = getOptionalTrimmedParam(searchParams, 'sortBy') as
    | ArticleSortField
    | undefined

  const normalized = normalizeArticleQuery({
    query: searchParams.get('query') ?? undefined,
    feedId,
    from: searchParams.get('from') ?? undefined,
    to: searchParams.get('to') ?? undefined,
    sortBy,
  })

  return omitUndefined({
    sortBy: normalized.sortBy,
    query: normalized.query,
    feedId: normalized.feedId,
    from: normalized.from,
    to: normalized.to,
  })
}

function parseSaranExportParams(searchParams: URLSearchParams): {
  format: 'csv' | 'jsonl'
  query: SaranExportQuery
} {
  const format = parseExportFormat(searchParams)
  const scope = parseExportScope(searchParams)
  const feedId = parseOptionalPositiveIntParam(searchParams.get('feedId'))
  const query =
    scope === 'saran'
      ? buildSaranScopeExportQuery(searchParams, feedId)
      : buildArticlesScopeExportQuery(searchParams, feedId)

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
    if (
      error instanceof ArticleValidationError ||
      error instanceof SaranValidationError
    ) {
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
