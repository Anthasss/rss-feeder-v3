import { createHash, timingSafeEqual } from 'node:crypto'
import { asc, desc, eq } from 'drizzle-orm'
import { articles, feeds, getDb, type Feed } from '@/db'
import type { FetchLike } from '@/lib/feed-fetcher'
import {
  collectFeed,
  createDrizzleCollectionRepository,
  type CollectionRepository,
} from './collect-core'
import type { FetchFeedFn } from './feeds-core'
import {
  createDrizzleSaranRepository,
  generateSaranForArticle,
  isRateLimitError,
  isServiceUnavailableError,
  SaranRateLimitError,
  SaranServiceUnavailableError,
  type GenerateSaranFn,
  type SaranRepository,
} from './saran-core'

const DEFAULT_CRON_CONCURRENCY = 5
export const DEFAULT_CRON_TIMEOUT_MS = 8000
export const DEFAULT_CRON_SARAN_BATCH_LIMIT = 5
const DEFAULT_CRON_SARAN_TIME_BUDGET_MS = 20000

export interface CronRepository extends CollectionRepository, SaranRepository {
  listActiveFeeds: () => Promise<Feed[]>
  listPendingSaranArticleIds: (limit: number) => Promise<number[]>
}

interface CronFetchDeps {
  repo: CronRepository
  fetchFeed?: FetchFeedFn
  fetch?: FetchLike
  timeoutMs?: number
  concurrency?: number
  now?: () => Date
  generateSaran?: GenerateSaranFn
  saranBatchLimit?: number
  saranTimeBudgetMs?: number
}

interface CronFeedOutcome {
  feedId: number
  status: 'success' | 'error'
  addedCount: number
  skippedCount: number
  errorMessage: string | null
}

type CronSaranStopReason =
  | 'completed'
  | 'rate_limited'
  | 'time_budget'
  | 'missing_api_key'

interface CronSaranSummary {
  attemptedCount: number
  completedCount: number
  noProblemCount: number
  errorCount: number
  generatedSaranCount: number
  stoppedReason: CronSaranStopReason
}

interface CronFetchSummary {
  ok: boolean
  totalActiveFeeds: number
  succeededCount: number
  failedCount: number
  addedCount: number
  skippedCount: number
  results: CronFeedOutcome[]
  saran: CronSaranSummary
}

function createDrizzleCronRepository(db = getDb()): CronRepository {
  return {
    ...createDrizzleCollectionRepository(db),
    ...createDrizzleSaranRepository(db),
    async listActiveFeeds() {
      return db
        .select()
        .from(feeds)
        .where(eq(feeds.isActive, true))
        .orderBy(asc(feeds.id))
    },
    async listPendingSaranArticleIds(limit) {
      if (limit <= 0) return []
      const rows = await db
        .select({ id: articles.id })
        .from(articles)
        .where(eq(articles.saranStatus, 'pending'))
        .orderBy(desc(articles.collectedAt), desc(articles.id))
        .limit(limit)
      return rows.map((row) => row.id)
    },
  }
}

/**
 * Verifies an HTTP `Authorization: Bearer <secret>` header against the expected
 * CRON_SECRET using SHA-256 digests and `timingSafeEqual`.
 */
function verifyCronSecret(
  authHeader: string | null | undefined,
  expectedSecret: string | undefined,
): boolean {
  if (!authHeader || !expectedSecret) {
    return false
  }
  if (!authHeader.startsWith('Bearer ')) {
    return false
  }
  const token = authHeader.slice('Bearer '.length)
  if (!token) {
    return false
  }

  const tokenDigest = createHash('sha256').update(token, 'utf8').digest()
  const expectedDigest = createHash('sha256')
    .update(expectedSecret, 'utf8')
    .digest()
  return timingSafeEqual(tokenDigest, expectedDigest)
}

function createEmptyCronSaranSummary(
  stoppedReason: CronSaranStopReason = 'completed',
): CronSaranSummary {
  return {
    attemptedCount: 0,
    completedCount: 0,
    noProblemCount: 0,
    errorCount: 0,
    generatedSaranCount: 0,
    stoppedReason,
  }
}

async function processCronSaranArticle(
  articleId: number,
  deps: CronFetchDeps,
  summary: CronSaranSummary,
): Promise<'continue' | 'rate_limited'> {
  summary.attemptedCount++
  try {
    const result = await generateSaranForArticle(
      { articleId },
      {
        repo: deps.repo,
        fetch: deps.fetch,
        generateSaran: deps.generateSaran,
        now: deps.now,
      },
    )
    if (result.status === 'completed') {
      summary.completedCount++
      summary.generatedSaranCount += result.saran.length
    } else if (result.status === 'no_problem') {
      summary.noProblemCount++
    }
    return 'continue'
  } catch (error) {
    if (error instanceof SaranRateLimitError || isRateLimitError(error)) {
      summary.stoppedReason = 'rate_limited'
      return 'rate_limited'
    }
    if (
      error instanceof SaranServiceUnavailableError ||
      isServiceUnavailableError(error)
    ) {
      return 'continue'
    }
    summary.errorCount++
    return 'continue'
  }
}

async function runCronSaranBatch(
  deps: CronFetchDeps,
  cronStartedAtMs: number,
): Promise<CronSaranSummary> {
  if (!deps.generateSaran && !process.env.GEMINI_API_KEY) {
    console.warn(
      '[cron] Skipping Saran generation: GEMINI_API_KEY is not set',
    )
    return createEmptyCronSaranSummary('missing_api_key')
  }

  const batchLimit = Math.max(
    0,
    deps.saranBatchLimit ?? DEFAULT_CRON_SARAN_BATCH_LIMIT,
  )
  if (batchLimit === 0) {
    return createEmptyCronSaranSummary('completed')
  }

  const now = deps.now ?? (() => new Date())
  const timeBudgetMs = Math.max(
    0,
    deps.saranTimeBudgetMs ?? DEFAULT_CRON_SARAN_TIME_BUDGET_MS,
  )
  const summary = createEmptyCronSaranSummary('completed')
  const pendingArticleIds =
    await deps.repo.listPendingSaranArticleIds(batchLimit)

  for (const articleId of pendingArticleIds) {
    if (now().getTime() - cronStartedAtMs >= timeBudgetMs) {
      summary.stoppedReason = 'time_budget'
      break
    }

    const outcome = await processCronSaranArticle(articleId, deps, summary)
    if (outcome === 'rate_limited') {
      break
    }
  }

  return summary
}

export async function runCronFetch(
  deps: CronFetchDeps,
): Promise<CronFetchSummary> {
  const now = deps.now ?? (() => new Date())
  const cronStartedAtMs = now().getTime()
  const activeFeeds = await deps.repo.listActiveFeeds()
  const timeoutMs = deps.timeoutMs ?? DEFAULT_CRON_TIMEOUT_MS
  const concurrency = Math.max(1, deps.concurrency ?? DEFAULT_CRON_CONCURRENCY)

  const results: CronFeedOutcome[] = new Array(activeFeeds.length)
  let nextIndex = 0

  async function worker() {
    while (nextIndex < activeFeeds.length) {
      const idx = nextIndex++
      const feed = activeFeeds[idx]
      try {
        const result = await collectFeed(
          { feedId: feed.id, trigger: 'cron' },
          {
            repo: deps.repo,
            fetchFeed: deps.fetchFeed,
            fetch: deps.fetch,
            timeoutMs,
            now: deps.now,
          },
        )
        results[idx] = {
          feedId: result.feedId,
          status: result.status,
          addedCount: result.addedCount,
          skippedCount: result.skippedCount,
          errorMessage: result.errorMessage,
        }
      } catch (error) {
        results[idx] = {
          feedId: feed.id,
          status: 'error',
          addedCount: 0,
          skippedCount: 0,
          errorMessage:
            error instanceof Error ? error.message : 'Unknown cron error',
        }
      }
    }
  }

  const workerCount = Math.min(concurrency, activeFeeds.length)
  await Promise.all(Array.from({ length: workerCount }, () => worker()))

  let succeededCount = 0
  let failedCount = 0
  let addedCount = 0
  let skippedCount = 0
  for (const outcome of results) {
    if (outcome.status === 'success') {
      succeededCount++
    } else {
      failedCount++
    }
    addedCount += outcome.addedCount
    skippedCount += outcome.skippedCount
  }

  const saran = await runCronSaranBatch(deps, cronStartedAtMs)

  return {
    ok: failedCount === 0,
    totalActiveFeeds: activeFeeds.length,
    succeededCount,
    failedCount,
    addedCount,
    skippedCount,
    results,
    saran,
  }
}

export async function handleCronFetchRequest(
  request: Request,
  deps: Partial<CronFetchDeps> & { cronSecret?: string } = {},
): Promise<Response> {
  const expectedSecret =
    deps.cronSecret !== undefined ? deps.cronSecret : process.env.CRON_SECRET

  if (!verifyCronSecret(request.headers.get('authorization'), expectedSecret)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const summary = await runCronFetch({
    repo: deps.repo ?? createDrizzleCronRepository(),
    fetchFeed: deps.fetchFeed,
    fetch: deps.fetch,
    timeoutMs: deps.timeoutMs,
    concurrency: deps.concurrency,
    now: deps.now,
    generateSaran: deps.generateSaran,
    saranBatchLimit: deps.saranBatchLimit,
    saranTimeBudgetMs: deps.saranTimeBudgetMs,
  })

  return Response.json(summary, { status: 200 })
}
