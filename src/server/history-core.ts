import { and, desc, eq, gte, ilike, lte, or, sql, type SQL } from 'drizzle-orm'
import { feeds, fetchRuns, getDb } from '@/db'
import { parseGmt8DateBoundary } from '@/lib/date-time'

export const FETCH_RUNS_PAGE_SIZE = 25

export type FetchRunStatus = 'success' | 'error'
export type FetchRunTrigger = 'manual' | 'cron'

export interface ListFetchRunsInput {
  query?: string | null
  feedId?: number | null
  status?: FetchRunStatus | null
  from?: Date | string | null
  to?: Date | string | null
  page?: number | null
}

export interface FetchRunHistoryItem {
  id: number
  feedId: number
  feedTitle: string
  status: FetchRunStatus
  trigger: FetchRunTrigger
  startedAt: Date
  finishedAt: Date | null
  durationMs: number | null
  addedCount: number
  skippedCount: number
  errorMessage: string | null
}

export interface ListFetchRunsResult {
  items: FetchRunHistoryItem[]
  totalCount: number
  page: number
  pageSize: number
  totalPages: number
}

export interface HistoryQueryFilters {
  query?: string
  feedId?: number
  status?: FetchRunStatus
  from?: Date
  to?: Date
  limit: number
  offset: number
}

export interface HistoryRepository {
  listFetchRuns: (filters: HistoryQueryFilters) => Promise<{
    items: FetchRunHistoryItem[]
    totalCount: number
  }>
}

export interface HistoryDeps {
  repo: HistoryRepository
}

export class HistoryValidationError extends Error {
  readonly status = 400

  constructor(message: string) {
    super(message)
    this.name = 'HistoryValidationError'
  }
}

export function createDrizzleHistoryRepository(
  db = getDb(),
): HistoryRepository {
  return {
    async listFetchRuns(filters) {
      const conditions: SQL[] = []
      if (filters.query !== undefined) {
        const pattern = `%${filters.query}%`
        const searchCondition = or(
          ilike(feeds.title, pattern),
          ilike(fetchRuns.errorMessage, pattern),
        )
        if (searchCondition) {
          conditions.push(searchCondition)
        }
      }
      if (filters.feedId !== undefined) {
        conditions.push(eq(fetchRuns.feedId, filters.feedId))
      }
      if (filters.status !== undefined) {
        conditions.push(eq(fetchRuns.status, filters.status))
      }
      if (filters.from !== undefined) {
        conditions.push(gte(fetchRuns.startedAt, filters.from))
      }
      if (filters.to !== undefined) {
        conditions.push(lte(fetchRuns.startedAt, filters.to))
      }

      const whereClause = conditions.length > 0 ? and(...conditions) : undefined

      const [items, countRows] = await Promise.all([
        db
          .select({
            id: fetchRuns.id,
            feedId: fetchRuns.feedId,
            feedTitle: feeds.title,
            status: fetchRuns.status,
            trigger: fetchRuns.trigger,
            startedAt: fetchRuns.startedAt,
            finishedAt: fetchRuns.finishedAt,
            durationMs: fetchRuns.durationMs,
            addedCount: fetchRuns.addedCount,
            skippedCount: fetchRuns.skippedCount,
            errorMessage: fetchRuns.errorMessage,
          })
          .from(fetchRuns)
          .innerJoin(feeds, eq(fetchRuns.feedId, feeds.id))
          .where(whereClause)
          .orderBy(desc(fetchRuns.startedAt), desc(fetchRuns.id))
          .limit(filters.limit)
          .offset(filters.offset),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(fetchRuns)
          .innerJoin(feeds, eq(fetchRuns.feedId, feeds.id))
          .where(whereClause),
      ])

      return {
        items,
        totalCount: Number(countRows[0]?.count ?? 0),
      }
    },
  }
}

function parseDateBoundary(
  value: Date | string | null | undefined,
  bound: 'from' | 'to',
): Date | undefined {
  try {
    return parseGmt8DateBoundary(value, bound)
  } catch {
    throw new HistoryValidationError(`Invalid "${bound}" date.`)
  }
}

/**
 * Returns paginated Fetch Runs ordered newest-first with Feed title and run
 * metadata, optionally filtered by Feed, status, and startedAt date range.
 */
export async function listFetchRuns(
  input: ListFetchRunsInput = {},
  deps: HistoryDeps,
): Promise<ListFetchRunsResult> {
  const page = input.page ?? 1
  if (typeof page !== 'number' || !Number.isInteger(page) || page <= 0) {
    throw new HistoryValidationError('Page must be a positive integer.')
  }

  const feedId =
    input.feedId !== undefined && input.feedId !== null
      ? input.feedId
      : undefined
  if (
    feedId !== undefined &&
    (typeof feedId !== 'number' || !Number.isInteger(feedId) || feedId <= 0)
  ) {
    throw new HistoryValidationError('Feed id must be a positive integer.')
  }

  const status =
    input.status !== undefined && input.status !== null
      ? input.status
      : undefined
  if (status !== undefined && status !== 'success' && status !== 'error') {
    throw new HistoryValidationError('Status must be "success" or "error".')
  }

  const trimmedQuery = input.query?.trim()
  const query =
    trimmedQuery && trimmedQuery.length > 0 ? trimmedQuery : undefined

  const from = parseDateBoundary(input.from, 'from')
  const to = parseDateBoundary(input.to, 'to')

  const { items, totalCount } = await deps.repo.listFetchRuns({
    query,
    feedId,
    status,
    from,
    to,
    limit: FETCH_RUNS_PAGE_SIZE,
    offset: (page - 1) * FETCH_RUNS_PAGE_SIZE,
  })

  return {
    items,
    totalCount,
    page,
    pageSize: FETCH_RUNS_PAGE_SIZE,
    totalPages: Math.ceil(totalCount / FETCH_RUNS_PAGE_SIZE),
  }
}
