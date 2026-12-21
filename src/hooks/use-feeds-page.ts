import * as React from 'react'
import { useFanoutFetchOptional } from '@/components/fanout-fetch-provider'
import { useFanoutFetch } from '@/hooks/use-fanout-fetch'
import type { Feed } from '@/db/schema'
import { selectBulkProgressItems } from '@/lib/fanout-fetch'

/**
 * Manages the Feeds page list state, fan-out fetching, and add/edit/delete
 * dialog visibility.
 */
export function useFeedsPage(initialFeeds: Feed[]) {
  const [feeds, setFeeds] = React.useState<Feed[]>(initialFeeds)
  const [isAddOpen, setIsAddOpen] = React.useState(false)
  const [editingFeed, setEditingFeed] = React.useState<Feed | null>(null)
  const [deletingFeed, setDeletingFeed] = React.useState<Feed | null>(null)

  const fanoutContext = useFanoutFetchOptional()
  const handleLocalFeedSucceeded = React.useCallback(
    (feedId: number, progress: { lastFetchedAt: Date | null }) => {
      if (!progress.lastFetchedAt) return
      const lastFetchedAt = progress.lastFetchedAt
      setFeeds((prev) =>
        prev.map((feed) =>
          feed.id === feedId ? { ...feed, lastFetchedAt } : feed,
        ),
      )
    },
    [],
  )
  const localFanout = useFanoutFetch({
    onFeedSucceeded: handleLocalFeedSucceeded,
  })
  const {
    progressByFeedId,
    bulkFeedIds,
    isBulkFetching,
    fetchSingleFeed,
    fetchAllActiveFeeds,
    clearBulkProgress,
  } = fanoutContext ?? localFanout

  React.useEffect(() => {
    if (!fanoutContext) return
    return fanoutContext.subscribeFeedSucceeded(handleLocalFeedSucceeded)
  }, [fanoutContext, handleLocalFeedSucceeded])

  const activeFeedCount = React.useMemo(
    () => feeds.filter((feed) => feed.isActive).length,
    [feeds],
  )

  const bulkProgressItems = React.useMemo(
    () => selectBulkProgressItems(bulkFeedIds, progressByFeedId),
    [bulkFeedIds, progressByFeedId],
  )

  const bulkCompletedCount = React.useMemo(
    () =>
      bulkProgressItems.filter(
        (item) => item.status === 'succeeded' || item.status === 'failed',
      ).length,
    [bulkProgressItems],
  )

  React.useEffect(() => {
    setFeeds(initialFeeds)
  }, [initialFeeds])

  const handleFeedUpdated = React.useCallback((updated: Feed) => {
    setFeeds((prev) =>
      prev.map((feed) => (feed.id === updated.id ? updated : feed)),
    )
  }, [])

  const handleFeedCreated = React.useCallback((created: Feed) => {
    setFeeds((prev) => [...prev, created])
  }, [])

  const handleFeedDeleted = React.useCallback((feedId: number) => {
    setFeeds((prev) => prev.filter((feed) => feed.id !== feedId))
  }, [])

  return {
    feeds,
    activeFeedCount,
    isBulkFetching,
    bulkProgressItems,
    bulkCompletedCount,
    progressByFeedId,
    clearBulkProgress,
    handleFetchSingle: (feed: Feed) => void fetchSingleFeed(feed),
    handleFetchAllActive: () => void fetchAllActiveFeeds(feeds),
    isAddOpen,
    setIsAddOpen,
    editingFeed,
    setEditingFeed,
    deletingFeed,
    setDeletingFeed,
    handleFeedUpdated,
    handleFeedCreated,
    handleFeedDeleted,
  }
}
