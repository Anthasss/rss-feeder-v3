import { eq } from 'drizzle-orm'
import { feeds, fetchRuns, getDb } from '@/db'

/**
 * Shared Drizzle select-and-join base for Fetch Run rows with their Feed title.
 */
export function selectFetchRunsWithFeed(db = getDb()) {
  return db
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
}

/**
 * Validates and normalizes positive-integer `page` (defaulting to 1) and
 * optional `feedId` query parameters using a caller-supplied error factory.
 */
export function parsePageAndFeedId(
  input: { page?: number | null; feedId?: number | null },
  createError: (message: string) => Error,
): { page: number; feedId: number | undefined } {
  const page = input.page ?? 1
  if (typeof page !== 'number' || !Number.isInteger(page) || page <= 0) {
    throw createError('Page must be a positive integer.')
  }

  const feedId =
    input.feedId !== undefined && input.feedId !== null
      ? input.feedId
      : undefined
  if (
    feedId !== undefined &&
    (typeof feedId !== 'number' || !Number.isInteger(feedId) || feedId <= 0)
  ) {
    throw createError('Feed id must be a positive integer.')
  }

  return { page, feedId }
}
