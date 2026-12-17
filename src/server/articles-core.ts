import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  lte,
  or,
  sql,
  type SQL,
} from 'drizzle-orm'
import {
  articles,
  feeds,
  generatedSaran,
  getDb,
  saran,
  type SaranStatus,
} from '@/db'
import { parseGmt8DateBoundary } from '@/lib/date-time'
import type { SaranItemDto } from './saran-core'

export const ARTICLE_PAGE_SIZE = 25

export type ArticleSortField = 'publishedAt' | 'collectedAt'
export type SortDirection = 'asc' | 'desc'
export type SaranStatusFilter = SaranStatus | 'all'

const VALID_SARAN_STATUSES: readonly SaranStatus[] = [
  'pending',
  'completed',
  'no_problem',
  'error',
]

export interface ListArticlesInput {
  query?: string
  feedId?: number
  saranStatus?: SaranStatusFilter
  from?: Date | string
  to?: Date | string
  sortBy?: ArticleSortField
  sortOrder?: SortDirection
  page?: number
}

export interface ArticleQuery {
  query?: string
  feedId?: number
  saranStatus?: SaranStatus
  from?: Date
  to?: Date
  sortBy: ArticleSortField
  sortOrder: SortDirection
  page: number
  pageSize: number
}

export interface ArticleListItem {
  id: number
  feedId: number
  feedTitle: string
  externalId: string
  title: string
  url: string | null
  author: string | null
  contentText: string | null
  publishedAt: Date | null
  collectedAt: Date
  saranStatus: SaranStatus
}

export interface ArticleDetail extends ArticleListItem {
  contentHtml: string | null
  saranError: string | null
  saranProcessedAt: Date | null
  saran: SaranItemDto[]
}

export interface ListArticlesResult {
  items: ArticleListItem[]
  totalCount: number
  page: number
  pageSize: number
  totalPages: number
}

export interface ArticlesRepository {
  listArticles: (query: ArticleQuery) => Promise<{
    items: ArticleListItem[]
    totalCount: number
  }>
  findArticleById: (id: number) => Promise<ArticleDetail | null>
}

interface ArticlesDeps {
  repo: ArticlesRepository
}

export class ArticleValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ArticleValidationError'
  }
}

export class ArticleNotFoundError extends Error {
  constructor(id: number) {
    super(`Article ${id} was not found.`)
    this.name = 'ArticleNotFoundError'
  }
}

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`)
}

function getArticleDateColumn(sortBy: ArticleSortField): SQL<Date> {
  return sortBy === 'collectedAt'
    ? sql<Date>`${articles.collectedAt}`
    : sql<Date>`COALESCE(${articles.publishedAt}, ${articles.collectedAt})`
}

export function buildArticleWhereClause(
  query: Pick<
    ArticleQuery,
    'query' | 'feedId' | 'saranStatus' | 'from' | 'to' | 'sortBy'
  >,
): SQL | undefined {
  const conditions: SQL[] = []

  if (query.feedId !== undefined) {
    conditions.push(eq(articles.feedId, query.feedId))
  }

  if (query.saranStatus !== undefined) {
    conditions.push(eq(articles.saranStatus, query.saranStatus))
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

  const dateColumn = getArticleDateColumn(query.sortBy)

  if (query.from !== undefined) {
    conditions.push(gte(dateColumn, query.from))
  }

  if (query.to !== undefined) {
    conditions.push(lte(dateColumn, query.to))
  }

  return conditions.length > 0 ? and(...conditions) : undefined
}

function parseOptionalDate(
  value: Date | string | undefined,
  bound: 'from' | 'to',
  label: string,
): Date | undefined {
  try {
    return parseGmt8DateBoundary(value, bound)
  } catch {
    throw new ArticleValidationError(`${label} must be a valid date.`)
  }
}

function parsePositiveInt(
  value: number | undefined,
  label: string,
): number | undefined {
  if (value === undefined) return undefined
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new ArticleValidationError(`${label} must be a positive integer.`)
  }
  return value
}

export function normalizeArticleQuery(input: ListArticlesInput): ArticleQuery {
  const trimmedQuery = input.query?.trim()
  const query = trimmedQuery && trimmedQuery.length > 0 ? trimmedQuery : undefined
  const feedId = parsePositiveInt(input.feedId, 'Feed id')
  const from = parseOptionalDate(input.from, 'from', 'From date')
  const to = parseOptionalDate(input.to, 'to', 'To date')

  if (from && to && from.getTime() > to.getTime()) {
    throw new ArticleValidationError(
      'From date must be on or before To date.',
    )
  }

  const sortBy = input.sortBy ?? 'publishedAt'
  if (sortBy !== 'publishedAt' && sortBy !== 'collectedAt') {
    throw new ArticleValidationError(
      'sortBy must be "publishedAt" or "collectedAt".',
    )
  }

  const sortOrder = input.sortOrder ?? 'desc'
  if (sortOrder !== 'asc' && sortOrder !== 'desc') {
    throw new ArticleValidationError('sortOrder must be "asc" or "desc".')
  }

  const page = parsePositiveInt(input.page, 'Page') ?? 1

  let saranStatus: SaranStatus | undefined
  if (input.saranStatus !== undefined && input.saranStatus !== 'all') {
    if (!VALID_SARAN_STATUSES.includes(input.saranStatus)) {
      throw new ArticleValidationError(
        'saranStatus must be "all", "pending", "completed", "no_problem", or "error".',
      )
    }
    saranStatus = input.saranStatus
  }

  return {
    query,
    feedId,
    saranStatus,
    from,
    to,
    sortBy,
    sortOrder,
    page,
    pageSize: ARTICLE_PAGE_SIZE,
  }
}

export function createDrizzleArticlesRepository(
  db = getDb(),
): ArticlesRepository {
  return {
    async listArticles(query) {
      const dateColumn = getArticleDateColumn(query.sortBy)
      const whereClause = buildArticleWhereClause(query)
      const orderByClauses =
        query.sortOrder === 'asc'
          ? [asc(dateColumn), asc(articles.id)]
          : [desc(dateColumn), desc(articles.id)]

      const offset = (query.page - 1) * query.pageSize

      const [{ totalCount }] = await db
        .select({ totalCount: count() })
        .from(articles)
        .where(whereClause)

      const items = await db
        .select({
          id: articles.id,
          feedId: articles.feedId,
          feedTitle: feeds.title,
          externalId: articles.externalId,
          title: articles.title,
          url: articles.url,
          author: articles.author,
          contentText: articles.contentText,
          publishedAt: articles.publishedAt,
          collectedAt: articles.collectedAt,
          saranStatus: articles.saranStatus,
        })
        .from(articles)
        .innerJoin(feeds, eq(articles.feedId, feeds.id))
        .where(whereClause)
        .orderBy(...orderByClauses)
        .limit(query.pageSize)
        .offset(offset)

      return { items, totalCount: Number(totalCount) }
    },

    async findArticleById(id) {
      const [row] = await db
        .select({
          id: articles.id,
          feedId: articles.feedId,
          feedTitle: feeds.title,
          externalId: articles.externalId,
          title: articles.title,
          url: articles.url,
          author: articles.author,
          contentHtml: articles.contentHtml,
          contentText: articles.contentText,
          publishedAt: articles.publishedAt,
          collectedAt: articles.collectedAt,
          saranStatus: articles.saranStatus,
          saranError: articles.saranError,
          saranProcessedAt: articles.saranProcessedAt,
        })
        .from(articles)
        .innerJoin(feeds, eq(articles.feedId, feeds.id))
        .where(eq(articles.id, id))
        .limit(1)

      if (!row) return null

      const saranRows = await db
        .select({
          id: saran.id,
          articleId: generatedSaran.articleId,
          masalah: generatedSaran.masalah,
          saran: saran.saran,
          buktiKutipan: generatedSaran.buktiKutipan,
          persona: generatedSaran.persona,
          createdAt: saran.createdAt,
        })
        .from(saran)
        .innerJoin(generatedSaran, eq(saran.id, generatedSaran.saranId))
        .where(eq(generatedSaran.articleId, id))
        .orderBy(asc(saran.id))

      return {
        ...row,
        saran: saranRows,
      }
    },
  }
}

/**
 * Queries Articles with keyword search, Feed/date filtering, sorting, and 25-per-page pagination.
 */
export async function listArticles(
  input: ListArticlesInput,
  deps: ArticlesDeps,
): Promise<ListArticlesResult> {
  const normalized = normalizeArticleQuery(input)
  const { items, totalCount } = await deps.repo.listArticles(normalized)

  return {
    items,
    totalCount,
    page: normalized.page,
    pageSize: normalized.pageSize,
    totalPages: Math.ceil(totalCount / normalized.pageSize),
  }
}

/**
 * Fetches a single Article's full sanitized HTML content and metadata by id.
 */
export async function getArticleById(
  input: { id: number },
  deps: ArticlesDeps,
): Promise<ArticleDetail> {
  const id = parsePositiveInt(input.id, 'Article id')
  if (id === undefined) {
    throw new ArticleValidationError('Article id must be a positive integer.')
  }

  const article = await deps.repo.findArticleById(id)
  if (!article) {
    throw new ArticleNotFoundError(id)
  }

  return article
}
