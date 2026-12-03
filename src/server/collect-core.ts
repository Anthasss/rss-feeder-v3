import { eq } from 'drizzle-orm'
import {
  articles,
  feeds,
  fetchRuns,
  getDb,
  type Feed,
  type FetchRun,
  type NewArticle,
  type NewFetchRun,
} from '@/db'
import { fetchAndParseFeed, type FetchLike } from '@/lib/feed-fetcher'
import { FeedNotFoundError, type FetchFeedFn } from './feeds-core'

export type FetchRunTrigger = 'manual' | 'cron'

export interface CollectFeedInput {
  feedId: number
  trigger?: FetchRunTrigger
}

export interface CollectFeedResult {
  feedId: number
  status: 'success' | 'error'
  trigger: FetchRunTrigger
  fetchRun: FetchRun
  addedCount: number
  skippedCount: number
  errorMessage: string | null
  lastFetchedAt: Date | null
}

export interface CollectionRepository {
  findFeedById: (id: number) => Promise<Feed | null>
  insertArticlesIgnoreDuplicates: (
    feedId: number,
    items: NewArticle[],
  ) => Promise<{ addedCount: number }>
  updateFeedLastFetchedAt: (
    feedId: number,
    lastFetchedAt: Date,
  ) => Promise<Feed | null>
  createFetchRun: (input: NewFetchRun) => Promise<FetchRun>
}

export interface CollectionDeps {
  repo: CollectionRepository
  fetchFeed?: FetchFeedFn
  fetch?: FetchLike
  timeoutMs?: number
  now?: () => Date
}

export function createDrizzleCollectionRepository(
  db = getDb(),
): CollectionRepository {
  return {
    async findFeedById(id) {
      const [row] = await db
        .select()
        .from(feeds)
        .where(eq(feeds.id, id))
        .limit(1)
      return row ?? null
    },
    async insertArticlesIgnoreDuplicates(_feedId, items) {
      if (items.length === 0) {
        return { addedCount: 0 }
      }
      const inserted = await db
        .insert(articles)
        .values(items)
        .onConflictDoNothing()
        .returning({ id: articles.id })
      return { addedCount: inserted.length }
    },
    async updateFeedLastFetchedAt(feedId, lastFetchedAt) {
      const [updated] = await db
        .update(feeds)
        .set({ lastFetchedAt })
        .where(eq(feeds.id, feedId))
        .returning()
      return updated ?? null
    },
    async createFetchRun(input) {
      const [created] = await db.insert(fetchRuns).values(input).returning()
      return created
    },
  }
}

/**
 * Formats a caught collection error for `fetch_runs.error_message` without
 * leaking raw SQL queries or bound parameter dumps from DrizzleQueryError.
 */
function formatCollectionErrorMessage(error: unknown): string {
  if (!(error instanceof Error)) {
    return 'Unknown collection error'
  }
  const message = error.message.trim()
  if (message.startsWith('Failed query:')) {
    const cause = (error as Error & { cause?: unknown }).cause
    if (cause instanceof Error && cause.message.trim()) {
      return `Database error: ${cause.message.trim()}`
    }
    return 'Database query failed during article collection'
  }
  return message || 'Unknown collection error'
}

/**
 * Collects Articles for a single Feed, deduplicating on (feed_id, external_id) and url,
 * updating `lastFetchedAt` on success, and always recording a Fetch Run.
 */
export async function collectFeed(
  input: CollectFeedInput,
  deps: CollectionDeps,
): Promise<CollectFeedResult> {
  const feed = await deps.repo.findFeedById(input.feedId)
  if (!feed) {
    throw new FeedNotFoundError(input.feedId)
  }

  const trigger: FetchRunTrigger = input.trigger ?? 'manual'
  const now = deps.now ?? (() => new Date())
  const startedAt = now()

  const fetchFeed: FetchFeedFn =
    deps.fetchFeed ??
    ((url: string) =>
      fetchAndParseFeed(url, {
        fetch: deps.fetch,
        timeoutMs: deps.timeoutMs,
      }))

  try {
    const parsed = await fetchFeed(feed.url)
    const collectedAt = now()

    const newArticles: NewArticle[] = parsed.articles.map((article) => ({
      feedId: feed.id,
      externalId: article.externalId,
      title: article.title,
      url: article.url,
      author: article.author,
      contentHtml: article.contentHtml,
      contentText: article.contentText,
      publishedAt: article.publishedAt,
      collectedAt,
    }))

    const { addedCount } = await deps.repo.insertArticlesIgnoreDuplicates(
      feed.id,
      newArticles,
    )
    const skippedCount = Math.max(0, newArticles.length - addedCount)

    const finishedAt = collectedAt
    const durationMs = Math.max(0, finishedAt.getTime() - startedAt.getTime())

    await deps.repo.updateFeedLastFetchedAt(feed.id, finishedAt)

    const fetchRun = await deps.repo.createFetchRun({
      feedId: feed.id,
      status: 'success',
      trigger,
      startedAt,
      finishedAt,
      durationMs,
      addedCount,
      skippedCount,
      errorMessage: null,
    })

    return {
      feedId: feed.id,
      status: 'success',
      trigger,
      fetchRun,
      addedCount,
      skippedCount,
      errorMessage: null,
      lastFetchedAt: finishedAt,
    }
  } catch (error) {
    console.error('[collectFeed] Collection failed', {
      feedId: feed.id,
      feedUrl: feed.url,
      trigger,
      error,
    })
    const finishedAt = now()
    const durationMs = Math.max(0, finishedAt.getTime() - startedAt.getTime())
    const errorMessage = formatCollectionErrorMessage(error)

    const fetchRun = await deps.repo.createFetchRun({
      feedId: feed.id,
      status: 'error',
      trigger,
      startedAt,
      finishedAt,
      durationMs,
      addedCount: 0,
      skippedCount: 0,
      errorMessage,
    })

    return {
      feedId: feed.id,
      status: 'error',
      trigger,
      fetchRun,
      addedCount: 0,
      skippedCount: 0,
      errorMessage,
      lastFetchedAt: feed.lastFetchedAt,
    }
  }
}
