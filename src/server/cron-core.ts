import { createHash, timingSafeEqual } from 'node:crypto'
import { asc, eq } from 'drizzle-orm'
import { feeds, getDb, type Feed } from '@/db'
import type { FetchLike } from '@/lib/feed-fetcher'
import {
  collectFeed,
  createDrizzleCollectionRepository,
  type CollectionRepository,
} from './collect-core'
import type { FetchFeedFn } from './feeds-core'

export const DEFAULT_CRON_CONCURRENCY = 5
export const DEFAULT_CRON_TIMEOUT_MS = 8000

export interface CronRepository extends CollectionRepository {
  listActiveFeeds: () => Promise<Feed[]>
}

export interface CronFetchDeps {
  repo: CronRepository
  fetchFeed?: FetchFeedFn
  fetch?: FetchLike
  timeoutMs?: number
  concurrency?: number
  now?: () => Date
}

export interface CronFeedOutcome {
  feedId: number
  status: 'success' | 'error'
  addedCount: number
  skippedCount: number
  errorMessage: string | null
}

export interface CronFetchSummary {
  ok: boolean
  totalActiveFeeds: number
  succeededCount: number
  failedCount: number
  addedCount: number
  skippedCount: number
  results: CronFeedOutcome[]
}

export function createDrizzleCronRepository(db = getDb()): CronRepository {
  return {
    ...createDrizzleCollectionRepository(db),
    async listActiveFeeds() {
      return db
        .select()
        .from(feeds)
        .where(eq(feeds.isActive, true))
        .orderBy(asc(feeds.id))
    },
  }
}

/**
 * Verifies an HTTP `Authorization: Bearer <secret>` header against the expected
 * CRON_SECRET using SHA-256 digests and `timingSafeEqual`.
 */
export function verifyCronSecret(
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

export async function runCronFetch(
  deps: CronFetchDeps,
): Promise<CronFetchSummary> {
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

  return {
    ok: failedCount === 0,
    totalActiveFeeds: activeFeeds.length,
    succeededCount,
    failedCount,
    addedCount,
    skippedCount,
    results,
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
  })

  return Response.json(summary, { status: 200 })
}
