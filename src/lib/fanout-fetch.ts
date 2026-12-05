import type { CollectFeedResult } from '@/server/collect-core'

export const DEFAULT_FANOUT_CONCURRENCY = 4

export type FeedFetchStatus = 'pending' | 'fetching' | 'succeeded' | 'failed'

export interface FanoutFeedTarget {
  id: number
  title: string
  isActive: boolean
}

export interface FeedFetchProgress {
  feedId: number
  feedTitle: string
  status: FeedFetchStatus
  addedCount: number
  skippedCount: number
  errorMessage: string | null
  lastFetchedAt: Date | null
}

export interface FanoutFetchOptions {
  concurrency?: number
  onProgress?: (
    progressById: Record<number, FeedFetchProgress>,
    updated: FeedFetchProgress,
  ) => void
}

export interface FanoutFetchSummary {
  results: FeedFetchProgress[]
  totalAdded: number
  totalSkipped: number
  succeededCount: number
  failedCount: number
}

export type CollectFeedInvoker = (feedId: number) => Promise<CollectFeedResult>

/**
 * Normalizes a CollectFeedResult or thrown error into a FeedFetchProgress entry.
 */
export function toFeedFetchProgress(
  feed: Pick<FanoutFeedTarget, 'id' | 'title'>,
  outcome:
    | { ok: true; result: CollectFeedResult }
    | { ok: false; error: unknown },
): FeedFetchProgress {
  if (!outcome.ok) {
    const message =
      outcome.error instanceof Error && outcome.error.message.trim()
        ? outcome.error.message
        : 'Unable to fetch Feed.'
    return {
      feedId: feed.id,
      feedTitle: feed.title,
      status: 'failed',
      addedCount: 0,
      skippedCount: 0,
      errorMessage: message,
      lastFetchedAt: null,
    }
  }

  const { result } = outcome
  if (result.status === 'error') {
    return {
      feedId: feed.id,
      feedTitle: feed.title,
      status: 'failed',
      addedCount: result.addedCount,
      skippedCount: result.skippedCount,
      errorMessage: result.errorMessage ?? 'Unable to fetch Feed.',
      lastFetchedAt: result.lastFetchedAt,
    }
  }

  return {
    feedId: feed.id,
    feedTitle: feed.title,
    status: 'succeeded',
    addedCount: result.addedCount,
    skippedCount: result.skippedCount,
    errorMessage: null,
    lastFetchedAt: result.lastFetchedAt,
  }
}

/**
 * Fans out manual collection requests across active Feeds with bounded concurrency,
 * skipping disabled Feeds and reporting live per-Feed progress.
 */
export async function fanoutFetchFeeds(
  feeds: FanoutFeedTarget[],
  collectFeed: CollectFeedInvoker,
  options: FanoutFetchOptions = {},
): Promise<FanoutFetchSummary> {
  const activeFeeds = feeds.filter((feed) => feed.isActive)
  if (activeFeeds.length === 0) {
    return {
      results: [],
      totalAdded: 0,
      totalSkipped: 0,
      succeededCount: 0,
      failedCount: 0,
    }
  }

  const concurrency = Math.max(
    1,
    Math.floor(options.concurrency ?? DEFAULT_FANOUT_CONCURRENCY),
  )

  const progressById: Record<number, FeedFetchProgress> = {}
  for (const feed of activeFeeds) {
    progressById[feed.id] = {
      feedId: feed.id,
      feedTitle: feed.title,
      status: 'pending',
      addedCount: 0,
      skippedCount: 0,
      errorMessage: null,
      lastFetchedAt: null,
    }
  }

  if (options.onProgress) {
    options.onProgress({ ...progressById }, progressById[activeFeeds[0].id])
  }

  let nextIndex = 0
  const results: FeedFetchProgress[] = new Array(activeFeeds.length)

  async function worker() {
    while (nextIndex < activeFeeds.length) {
      const currentIndex = nextIndex
      nextIndex += 1
      const feed = activeFeeds[currentIndex]

      const fetchingEntry: FeedFetchProgress = {
        ...progressById[feed.id],
        status: 'fetching',
      }
      progressById[feed.id] = fetchingEntry
      options.onProgress?.({ ...progressById }, fetchingEntry)

      let finalEntry: FeedFetchProgress
      try {
        const result = await collectFeed(feed.id)
        finalEntry = toFeedFetchProgress(feed, { ok: true, result })
      } catch (error) {
        finalEntry = toFeedFetchProgress(feed, { ok: false, error })
      }

      progressById[feed.id] = finalEntry
      results[currentIndex] = finalEntry
      options.onProgress?.({ ...progressById }, finalEntry)
    }
  }

  const workerCount = Math.min(concurrency, activeFeeds.length)
  await Promise.all(Array.from({ length: workerCount }, () => worker()))

  let totalAdded = 0
  let totalSkipped = 0
  let succeededCount = 0
  let failedCount = 0

  for (const item of results) {
    totalAdded += item.addedCount
    totalSkipped += item.skippedCount
    if (item.status === 'succeeded') {
      succeededCount += 1
    } else {
      failedCount += 1
    }
  }

  return {
    results,
    totalAdded,
    totalSkipped,
    succeededCount,
    failedCount,
  }
}

/**
 * Derives ordered FeedFetchProgress items from bulkFeedIds and a progress map.
 */
export function selectBulkProgressItems(
  bulkFeedIds: readonly number[],
  progressByFeedId: Record<number, FeedFetchProgress | undefined>,
): FeedFetchProgress[] {
  return bulkFeedIds
    .map((id) => progressByFeedId[id])
    .filter((item): item is FeedFetchProgress => Boolean(item))
}
