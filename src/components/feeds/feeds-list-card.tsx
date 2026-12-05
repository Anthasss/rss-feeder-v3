import * as React from 'react'
import { Pencil, Plus, Power, RefreshCw, Trash2 } from 'lucide-react'
import { BulkFetchProgressList } from '@/components/bulk-fetch-progress-list'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import type { Feed } from '@/db/schema'
import { formatGmt8Timestamp } from '@/lib/date-time'
import { getErrorMessage } from '@/lib/error'
import type { FeedFetchProgress } from '@/lib/fanout-fetch'
import { toggleFeedActiveFn } from '@/server/feeds'

interface FeedTableRowProps {
  feed: Feed
  fetchProgress: FeedFetchProgress | undefined
  isBulkFetching: boolean
  isToggling: boolean
  onFetchSingle: (feed: Feed) => void
  onToggleActive: (feed: Feed) => void
  onEditClick: (feed: Feed) => void
  onDeleteClick: (feed: Feed) => void
}

function FeedTableRow({
  feed,
  fetchProgress,
  isBulkFetching,
  isToggling,
  onFetchSingle,
  onToggleActive,
  onEditClick,
  onDeleteClick,
}: FeedTableRowProps) {
  const isFetchingFeed = fetchProgress?.status === 'fetching'
  const isFetchPending = fetchProgress?.status === 'pending'

  return (
    <tr className="bg-card transition-colors hover:bg-secondary/30">
      <td className="px-4 py-3 align-top">
        <div className="font-medium text-foreground">{feed.title}</div>
        <div className="mt-0.5 break-all font-mono text-xs text-muted-foreground">
          {feed.url}
        </div>
        {feed.description && (
          <p className="mt-1 text-xs text-muted-foreground">
            {feed.description}
          </p>
        )}
        {fetchProgress?.status === 'pending' && (
          <p className="mt-1.5 font-mono text-xs text-muted-foreground">
            Pending fetch...
          </p>
        )}
        {fetchProgress?.status === 'fetching' && (
          <p className="mt-1.5 font-mono text-xs text-primary">Fetching...</p>
        )}
        {fetchProgress?.status === 'succeeded' && (
          <p className="mt-1.5 font-mono text-xs text-foreground">
            {fetchProgress.addedCount} added, {fetchProgress.skippedCount}{' '}
            skipped
          </p>
        )}
        {fetchProgress?.status === 'failed' && (
          <p
            role="status"
            className="mt-1.5 font-mono text-xs text-destructive"
          >
            {fetchProgress.errorMessage ?? 'Unable to fetch Feed.'}
          </p>
        )}
      </td>
      <td className="px-4 py-3 align-top">
        <Badge variant={feed.isActive ? 'default' : 'secondary'}>
          {feed.isActive ? 'Active' : 'Disabled'}
        </Badge>
      </td>
      <td className="px-4 py-3 align-top font-mono text-xs text-muted-foreground whitespace-nowrap">
        {formatGmt8Timestamp(feed.lastFetchedAt, 'Never')}
      </td>
      <td className="px-4 py-3 align-top text-right whitespace-nowrap">
        <div className="inline-flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isBulkFetching || isFetchingFeed || isFetchPending}
            aria-label={`Fetch ${feed.title}`}
            onClick={() => onFetchSingle(feed)}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isFetchingFeed ? 'animate-spin' : ''}`}
            />
            {isFetchingFeed ? 'Fetching...' : 'Fetch'}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isToggling}
            aria-label={`${feed.isActive ? 'Disable' : 'Enable'} ${feed.title}`}
            onClick={() => onToggleActive(feed)}
          >
            <Power className="h-3.5 w-3.5" />
            {feed.isActive ? 'Disable' : 'Enable'}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={`Edit ${feed.title}`}
            onClick={() => onEditClick(feed)}
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={`Delete ${feed.title}`}
            className="hover:border-destructive hover:text-destructive"
            onClick={() => onDeleteClick(feed)}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </Button>
        </div>
      </td>
    </tr>
  )
}

interface FeedsListCardProps {
  feeds: Feed[]
  activeFeedCount: number
  isBulkFetching: boolean
  bulkProgressItems: FeedFetchProgress[]
  bulkCompletedCount: number
  progressByFeedId: Record<number, FeedFetchProgress | undefined>
  onAddClick: () => void
  onEditClick: (feed: Feed) => void
  onDeleteClick: (feed: Feed) => void
  onFetchSingle: (feed: Feed) => void
  onFetchAllActive: () => void
  onClearBulkProgress: () => void
  onFeedUpdated: (feed: Feed) => void
}

/**
 * Displays the configured Feeds table, bulk fetch progress, and Feed action
 * controls, owning local active-toggle state and `toggleFeedActiveFn` calls.
 */
export function FeedsListCard({
  feeds,
  activeFeedCount,
  isBulkFetching,
  bulkProgressItems,
  bulkCompletedCount,
  progressByFeedId,
  onAddClick,
  onEditClick,
  onDeleteClick,
  onFetchSingle,
  onFetchAllActive,
  onClearBulkProgress,
  onFeedUpdated,
}: FeedsListCardProps) {
  const [togglingId, setTogglingId] = React.useState<number | null>(null)
  const [actionError, setActionError] = React.useState<string | null>(null)

  async function handleToggleActive(feed: Feed) {
    setActionError(null)
    setTogglingId(feed.id)
    try {
      const updated = await toggleFeedActiveFn({
        data: { id: feed.id, isActive: !feed.isActive },
      })
      onFeedUpdated(updated)
    } catch (error) {
      setActionError(
        getErrorMessage(error, `Unable to update status for "${feed.title}".`),
      )
    } finally {
      setTogglingId(null)
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Configured Feeds</CardTitle>
          <CardDescription>
            {feeds.length} {feeds.length === 1 ? 'Feed' : 'Feeds'} configured in
            this workspace.
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={onAddClick}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Feed
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isBulkFetching || activeFeedCount === 0}
            onClick={onFetchAllActive}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isBulkFetching ? 'animate-spin' : ''}`}
            />
            {isBulkFetching
              ? 'Fetching Active Feeds...'
              : 'Fetch All Active Feeds'}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {bulkProgressItems.length > 0 && (
          <section
            aria-label="Bulk fetch progress"
            className="mb-4 border border-border bg-secondary/30 p-4"
          >
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-border pb-2">
              <div className="text-xs font-medium uppercase tracking-wider text-foreground">
                Bulk Fetch Progress ({bulkCompletedCount} /{' '}
                {bulkProgressItems.length} completed)
              </div>
              {!isBulkFetching && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onClearBulkProgress}
                >
                  Dismiss
                </Button>
              )}
            </div>
            <BulkFetchProgressList items={bulkProgressItems} />
          </section>
        )}
        {actionError && (
          <p
            role="alert"
            className="mb-4 border border-destructive/50 bg-destructive/10 px-3 py-2 text-xs text-destructive"
          >
            {actionError}
          </p>
        )}
        {feeds.length === 0 ? (
          <div className="border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            No Feeds added yet. Add an RSS or Atom Feed URL to start collecting
            Articles.
          </div>
        ) : (
          <div className="overflow-x-auto border border-border">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-border bg-secondary/60 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Feed</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Last Fetched</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {feeds.map((feed) => (
                  <FeedTableRow
                    key={feed.id}
                    feed={feed}
                    fetchProgress={progressByFeedId[feed.id]}
                    isBulkFetching={isBulkFetching}
                    isToggling={togglingId === feed.id}
                    onFetchSingle={onFetchSingle}
                    onToggleActive={handleToggleActive}
                    onEditClick={onEditClick}
                    onDeleteClick={onDeleteClick}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
