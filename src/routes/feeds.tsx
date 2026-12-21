// NOTE: Router
import { createFileRoute } from '@tanstack/react-router'

// NOTE: Components
import { AddFeedDialog } from '@/components/feeds/add-feed-dialog'
import { DeleteFeedDialog } from '@/components/feeds/delete-feed-dialog'
import { EditFeedDialog } from '@/components/feeds/edit-feed-dialog'
import { FeedsListCard } from '@/components/feeds/feeds-list-card'
import { PageHeader } from '@/components/page-header'

// NOTE: Hooks
import { useFeedsPage } from '@/hooks/use-feeds-page'

// NOTE: Libraries, server functions & types
import type { Feed } from '@/db/schema'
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
 * Top-level Feeds page composing the Feed list card and its add/edit/delete
 * dialogs.
 */
export function FeedsPage({ initialFeeds = [] }: FeedsPageProps) {
  const {
    feeds,
    activeFeedCount,
    isBulkFetching,
    bulkProgressItems,
    bulkCompletedCount,
    progressByFeedId,
    clearBulkProgress,
    handleFetchSingle,
    handleFetchAllActive,
    isAddOpen,
    setIsAddOpen,
    editingFeed,
    setEditingFeed,
    deletingFeed,
    setDeletingFeed,
    handleFeedUpdated,
    handleFeedCreated,
    handleFeedDeleted,
  } = useFeedsPage(initialFeeds)

  return (
    <div className="space-y-6">
      {/* NOTE: Page header at the top */}
      <PageHeader
        title="Feeds"
        description="Subscribe to RSS and Atom Feeds, manage active status, and edit Feed details."
      />

      {/* NOTE: Feed list + bulk fetch progress in the main content area */}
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
        onFetchSingle={handleFetchSingle}
        onFetchAllActive={handleFetchAllActive}
        onClearBulkProgress={clearBulkProgress}
        onFeedUpdated={handleFeedUpdated}
      />

      {/* NOTE: Add/Edit/Delete dialogs as modal overlays */}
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
