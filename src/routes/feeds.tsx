import * as React from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { AddFeedDialog } from '@/components/feeds/add-feed-dialog'
import { DeleteFeedDialog } from '@/components/feeds/delete-feed-dialog'
import { EditFeedDialog } from '@/components/feeds/edit-feed-dialog'
import { useFanoutFetchOptional } from '@/components/fanout-fetch-provider'
import { FeedsListCard } from '@/components/feeds/feeds-list-card'
import { PageHeader } from '@/components/page-header'
import type { Feed } from '@/db/schema'
import { useFanoutFetch } from '@/hooks/use-fanout-fetch'
import { selectBulkProgressItems } from '@/lib/fanout-fetch'
import { listFeedsFn } from '@/server/feeds'

export const Route = createFileRoute('/feeds')({
  loader: async () => {
    const feeds = await listFeedsFn()
    return { feeds }
  },
  component: FeedsRouteComponent,
})

function FeedsRouteComponent() {
  const { feeds } = Route.useLoaderData()
  return <FeedsPage initialFeeds={feeds} />
}

interface FeedsPageProps {
  initialFeeds?: Feed[]
}

/**
 * Top-level Feeds page coordinating Feed list state, fan-out fetching, and
 * add/edit/delete dialog visibility.
 */
export function FeedsPage({ initialFeeds = [] }: FeedsPageProps) {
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Feeds"
        description="Subscribe to RSS and Atom Feeds, manage active status, and edit Feed details."
      />

      <FeedsListCard
        feeds={feeds}
        activeFeedCount={activeFeedCount}
        isBulkFetching={isBulkFetching}
        bulkProgressItems={bulkProgressItems}
        bulkCompletedCount={bulkCompletedCount}
        progressByFeedId={progressByFeedId}
        onAddClick={() => setIsAddOpen(true)}
        onEditClick={setEditingFeed}
        onDeleteClick={setDeletingFeed}
        onFetchSingle={(feed) => void fetchSingleFeed(feed)}
        onFetchAllActive={() => void fetchAllActiveFeeds(feeds)}
        onClearBulkProgress={clearBulkProgress}
        onFeedUpdated={handleFeedUpdated}
      />

      <AddFeedDialog
        open={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        onCreated={handleFeedCreated}
      />

      <EditFeedDialog
        feed={editingFeed}
        onClose={() => setEditingFeed(null)}
        onUpdated={handleFeedUpdated}
      />

      <DeleteFeedDialog
        feed={deletingFeed}
        onClose={() => setDeletingFeed(null)}
        onDeleted={handleFeedDeleted}
      />
    </div>
  )
}
