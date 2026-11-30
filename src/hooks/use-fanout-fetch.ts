import * as React from 'react'
import {
  DEFAULT_FANOUT_CONCURRENCY,
  fanoutFetchFeeds,
  toFeedFetchProgress,
  type CollectFeedInvoker,
  type FanoutFeedTarget,
  type FanoutFetchSummary,
  type FeedFetchProgress,
} from '@/lib/fanout-fetch'
import { collectFeedFn } from '@/server/collect'

export interface UseFanoutFetchOptions {
  concurrency?: number
  collectFeed?: CollectFeedInvoker
  onFeedSucceeded?: (feedId: number, progress: FeedFetchProgress) => void
}

export interface UseFanoutFetchReturn {
  progressByFeedId: Record<number, FeedFetchProgress>
  bulkFeedIds: number[]
  isBulkFetching: boolean
  fetchSingleFeed: (
    feed: Pick<FanoutFeedTarget, 'id' | 'title'>,
  ) => Promise<FeedFetchProgress>
  fetchAllActiveFeeds: (
    feeds: FanoutFeedTarget[],
  ) => Promise<FanoutFetchSummary | null>
  clearBulkProgress: () => void
}

const defaultCollectFeed: CollectFeedInvoker = (feedId) =>
  collectFeedFn({ data: { feedId } })

/**
 * Reusable React hook for manual single-Feed collection and bounded-concurrency
 * bulk fan-out collection with live per-Feed progress.
 */
export function useFanoutFetch(
  options: UseFanoutFetchOptions = {},
): UseFanoutFetchReturn {
  const {
    concurrency = DEFAULT_FANOUT_CONCURRENCY,
    collectFeed = defaultCollectFeed,
    onFeedSucceeded,
  } = options

  const [progressByFeedId, setProgressByFeedId] = React.useState<
    Record<number, FeedFetchProgress>
  >({})
  const [bulkFeedIds, setBulkFeedIds] = React.useState<number[]>([])
  const [isBulkFetching, setIsBulkFetching] = React.useState(false)

  const onFeedSucceededRef = React.useRef(onFeedSucceeded)
  onFeedSucceededRef.current = onFeedSucceeded

  const collectFeedRef = React.useRef(collectFeed)
  collectFeedRef.current = collectFeed

  const fetchSingleFeed = React.useCallback(
    async (
      feed: Pick<FanoutFeedTarget, 'id' | 'title'>,
    ): Promise<FeedFetchProgress> => {
      setProgressByFeedId((prev) => ({
        ...prev,
        [feed.id]: {
          feedId: feed.id,
          feedTitle: feed.title,
          status: 'fetching',
          addedCount: 0,
          skippedCount: 0,
          errorMessage: null,
          lastFetchedAt: prev[feed.id]?.lastFetchedAt ?? null,
        },
      }))

      let entry: FeedFetchProgress
      try {
        const result = await collectFeedRef.current(feed.id)
        entry = toFeedFetchProgress(feed, { ok: true, result })
      } catch (error) {
        entry = toFeedFetchProgress(feed, { ok: false, error })
      }

      setProgressByFeedId((prev) => ({
        ...prev,
        [feed.id]: entry,
      }))

      if (entry.status === 'succeeded') {
        onFeedSucceededRef.current?.(feed.id, entry)
      }

      return entry
    },
    [],
  )

  const fetchAllActiveFeeds = React.useCallback(
    async (feeds: FanoutFeedTarget[]): Promise<FanoutFetchSummary | null> => {
      const activeFeeds = feeds.filter((feed) => feed.isActive)
      if (activeFeeds.length === 0) {
        return null
      }

      setIsBulkFetching(true)
      setBulkFeedIds(activeFeeds.map((feed) => feed.id))

      try {
        return await fanoutFetchFeeds(
          activeFeeds,
          (feedId) => collectFeedRef.current(feedId),
          {
            concurrency,
            onProgress: (nextMap, updated) => {
              setProgressByFeedId((prev) => ({ ...prev, ...nextMap }))
              if (updated.status === 'succeeded') {
                onFeedSucceededRef.current?.(updated.feedId, updated)
              }
            },
          },
        )
      } finally {
        setIsBulkFetching(false)
      }
    },
    [concurrency],
  )

  const clearBulkProgress = React.useCallback(() => {
    setBulkFeedIds((prev) => (isBulkFetching ? prev : []))
  }, [isBulkFetching])

  return {
    progressByFeedId,
    bulkFeedIds,
    isBulkFetching,
    fetchSingleFeed,
    fetchAllActiveFeeds,
    clearBulkProgress,
  }
}
