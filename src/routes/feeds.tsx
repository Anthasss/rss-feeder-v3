import * as React from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Pencil, Plus, Power, RefreshCw, Trash2 } from 'lucide-react'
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
import { useFanoutFetch } from '@/hooks/use-fanout-fetch'
import type { FeedFetchProgress } from '@/lib/fanout-fetch'
import {
  createFeedFn,
  deleteFeedFn,
  listFeedsFn,
  toggleFeedActiveFn,
  updateFeedFn,
} from '@/server/feeds'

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

function formatLastFetchedAt(value: Date | string | null): string {
  if (!value) return 'Never'
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return 'Never'
  return `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`
}

function validateHttpUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim()
  if (!trimmed) {
    return 'Please enter a valid http:// or https:// URL.'
  }
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return 'Please enter a valid http:// or https:// URL.'
    }
    return null
  } catch {
    return 'Please enter a valid http:// or https:// URL.'
  }
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message
  }
  return fallback
}

const INPUT_CLASS =
  'flex h-9 w-full rounded-none border border-input bg-background px-3 py-1 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50'

export interface FeedsPageProps {
  initialFeeds?: Feed[]
}

export function FeedsPage({ initialFeeds = [] }: FeedsPageProps) {
  const [feeds, setFeeds] = React.useState<Feed[]>(initialFeeds)
  const [isAddOpen, setIsAddOpen] = React.useState(false)
  const [addUrl, setAddUrl] = React.useState('')
  const [addTitle, setAddTitle] = React.useState('')
  const [addDescription, setAddDescription] = React.useState('')
  const [addError, setAddError] = React.useState<string | null>(null)
  const [isAdding, setIsAdding] = React.useState(false)

  const [editingFeed, setEditingFeed] = React.useState<Feed | null>(null)
  const [editTitle, setEditTitle] = React.useState('')
  const [editUrl, setEditUrl] = React.useState('')
  const [editDescription, setEditDescription] = React.useState('')
  const [editError, setEditError] = React.useState<string | null>(null)
  const [isSavingEdit, setIsSavingEdit] = React.useState(false)

  const [togglingId, setTogglingId] = React.useState<number | null>(null)
  const [actionError, setActionError] = React.useState<string | null>(null)

  const [deletingFeed, setDeletingFeed] = React.useState<Feed | null>(null)
  const [deleteError, setDeleteError] = React.useState<string | null>(null)
  const [isDeleting, setIsDeleting] = React.useState(false)

  const {
    progressByFeedId,
    bulkFeedIds,
    isBulkFetching,
    fetchSingleFeed,
    fetchAllActiveFeeds,
    clearBulkProgress,
  } = useFanoutFetch({
    onFeedSucceeded: (feedId, progress) => {
      if (!progress.lastFetchedAt) return
      const lastFetchedAt = progress.lastFetchedAt
      setFeeds((prev) =>
        prev.map((item) =>
          item.id === feedId ? { ...item, lastFetchedAt } : item,
        ),
      )
    },
  })

  const activeFeedCount = React.useMemo(
    () => feeds.filter((feed) => feed.isActive).length,
    [feeds],
  )

  const bulkProgressItems = React.useMemo(
    () =>
      bulkFeedIds
        .map((id) => progressByFeedId[id])
        .filter((item): item is FeedFetchProgress => Boolean(item)),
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

  function openEditDialog(feed: Feed) {
    setEditingFeed(feed)
    setEditTitle(feed.title)
    setEditUrl(feed.url)
    setEditDescription(feed.description ?? '')
    setEditError(null)
  }

  function closeEditDialog() {
    if (isSavingEdit) return
    setEditingFeed(null)
    setEditError(null)
  }

  async function handleSaveEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editingFeed) return

    const urlError = validateHttpUrl(editUrl)
    if (urlError) {
      setEditError(urlError)
      return
    }

    const trimmedTitle = editTitle.trim()
    if (!trimmedTitle && editUrl.trim() === editingFeed.url) {
      setEditError('Feed title is required.')
      return
    }

    setEditError(null)
    setIsSavingEdit(true)

    try {
      const trimmedDescription = editDescription.trim()
      const updated = await updateFeedFn({
        data: {
          id: editingFeed.id,
          url: editUrl.trim(),
          title: trimmedTitle ? trimmedTitle : null,
          description: trimmedDescription ? trimmedDescription : null,
        },
      })
      setFeeds((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      )
      setEditingFeed(null)
    } catch (error) {
      setEditError(
        getErrorMessage(error, 'Unable to update Feed. Please check your input.'),
      )
    } finally {
      setIsSavingEdit(false)
    }
  }

  async function handleToggleActive(feed: Feed) {
    setActionError(null)
    setTogglingId(feed.id)
    try {
      const updated = await toggleFeedActiveFn({
        data: { id: feed.id, isActive: !feed.isActive },
      })
      setFeeds((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      )
    } catch (error) {
      setActionError(
        getErrorMessage(error, `Unable to update status for "${feed.title}".`),
      )
    } finally {
      setTogglingId(null)
    }
  }

  function openDeleteDialog(feed: Feed) {
    setDeletingFeed(feed)
    setDeleteError(null)
  }

  function closeDeleteDialog() {
    if (isDeleting) return
    setDeletingFeed(null)
    setDeleteError(null)
  }

  async function handleConfirmDelete() {
    if (!deletingFeed) return
    setDeleteError(null)
    setIsDeleting(true)
    try {
      await deleteFeedFn({ data: { id: deletingFeed.id } })
      setFeeds((prev) => prev.filter((item) => item.id !== deletingFeed.id))
      setDeletingFeed(null)
    } catch (error) {
      setDeleteError(
        getErrorMessage(error, `Unable to delete "${deletingFeed.title}".`),
      )
    } finally {
      setIsDeleting(false)
    }
  }

  function openAddDialog() {
    setAddUrl('')
    setAddTitle('')
    setAddDescription('')
    setAddError(null)
    setIsAddOpen(true)
  }

  function closeAddDialog() {
    if (isAdding) return
    setIsAddOpen(false)
    setAddUrl('')
    setAddTitle('')
    setAddDescription('')
    setAddError(null)
  }

  React.useEffect(() => {
    if (!isAddOpen) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isAdding) {
        setIsAddOpen(false)
        setAddUrl('')
        setAddTitle('')
        setAddDescription('')
        setAddError(null)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isAddOpen, isAdding])

  async function handleAddFeed(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const urlError = validateHttpUrl(addUrl)
    if (urlError) {
      setAddError(urlError)
      return
    }

    setAddError(null)
    setIsAdding(true)

    try {
      const trimmedTitle = addTitle.trim()
      const trimmedDescription = addDescription.trim()
      const created = await createFeedFn({
        data: {
          url: addUrl.trim(),
          title: trimmedTitle ? trimmedTitle : undefined,
          description: trimmedDescription ? trimmedDescription : undefined,
        },
      })
      setFeeds((prev) => [...prev, created])
      setIsAddOpen(false)
      setAddUrl('')
      setAddTitle('')
      setAddDescription('')
      setAddError(null)
    } catch (error) {
      setAddError(
        getErrorMessage(error, 'Unable to add Feed. Please check the URL.'),
      )
    } finally {
      setIsAdding(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-4">
        <h1 className="text-2xl font-semibold tracking-tight">Feeds</h1>
        <p className="text-sm text-muted-foreground">
          Subscribe to RSS and Atom Feeds, manage active status, and edit Feed
          details.
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Configured Feeds</CardTitle>
            <CardDescription>
              {feeds.length} {feeds.length === 1 ? 'Feed' : 'Feeds'} configured
              in this workspace.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={openAddDialog}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Feed
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBulkFetching || activeFeedCount === 0}
              onClick={() => void fetchAllActiveFeeds(feeds)}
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
                    onClick={clearBulkProgress}
                  >
                    Dismiss
                  </Button>
                )}
              </div>
              <ul className="space-y-1.5 text-xs">
                {bulkProgressItems.map((item) => (
                  <li
                    key={item.feedId}
                    className="flex flex-wrap items-center justify-between gap-2 border border-border/60 bg-background px-3 py-2"
                  >
                    <span className="font-medium text-foreground">
                      {item.feedTitle}
                    </span>
                    {item.status === 'pending' && (
                      <span className="font-mono text-muted-foreground">
                        Pending
                      </span>
                    )}
                    {item.status === 'fetching' && (
                      <span className="font-mono text-primary">
                        Fetching...
                      </span>
                    )}
                    {item.status === 'succeeded' && (
                      <span className="font-mono text-foreground">
                        {item.addedCount} added, {item.skippedCount} skipped
                      </span>
                    )}
                    {item.status === 'failed' && (
                      <span className="font-mono text-destructive">
                        {item.errorMessage ?? 'Unable to fetch Feed.'}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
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
              No Feeds added yet. Add an RSS or Atom Feed URL to start
              collecting Articles.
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
                  {feeds.map((feed) => {
                    const fetchProgress = progressByFeedId[feed.id]
                    const isFetchingFeed = fetchProgress?.status === 'fetching'
                    const isFetchPending = fetchProgress?.status === 'pending'

                    return (
                      <tr
                        key={feed.id}
                        className="bg-card transition-colors hover:bg-secondary/30"
                      >
                        <td className="px-4 py-3 align-top">
                          <div className="font-medium text-foreground">
                            {feed.title}
                          </div>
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
                            <p className="mt-1.5 font-mono text-xs text-primary">
                              Fetching...
                            </p>
                          )}
                          {fetchProgress?.status === 'succeeded' && (
                            <p className="mt-1.5 font-mono text-xs text-foreground">
                              {fetchProgress.addedCount} added,{' '}
                              {fetchProgress.skippedCount} skipped
                            </p>
                          )}
                          {fetchProgress?.status === 'failed' && (
                            <p
                              role="status"
                              className="mt-1.5 font-mono text-xs text-destructive"
                            >
                              {fetchProgress.errorMessage ??
                                'Unable to fetch Feed.'}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 align-top">
                          <Badge variant={feed.isActive ? 'default' : 'secondary'}>
                            {feed.isActive ? 'Active' : 'Disabled'}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 align-top font-mono text-xs text-muted-foreground whitespace-nowrap">
                          {formatLastFetchedAt(feed.lastFetchedAt)}
                        </td>
                        <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={
                                isBulkFetching ||
                                isFetchingFeed ||
                                isFetchPending
                              }
                              aria-label={`Fetch ${feed.title}`}
                              onClick={() => void fetchSingleFeed(feed)}
                            >
                              <RefreshCw
                                className={`h-3.5 w-3.5 ${isFetchingFeed ? 'animate-spin' : ''
                                  }`}
                              />
                              {isFetchingFeed ? 'Fetching...' : 'Fetch'}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={togglingId === feed.id}
                              aria-label={`${feed.isActive ? 'Disable' : 'Enable'} ${feed.title}`}
                              onClick={() => handleToggleActive(feed)}
                            >
                              <Power className="h-3.5 w-3.5" />
                              {feed.isActive ? 'Disable' : 'Enable'}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              aria-label={`Edit ${feed.title}`}
                              onClick={() => openEditDialog(feed)}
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
                              onClick={() => openDeleteDialog(feed)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </Button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {isAddOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              closeAddDialog()
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-feed-dialog-title"
            className="w-full max-w-lg rounded-none border border-border bg-card text-card-foreground shadow-lg"
          >
            <div className="border-b border-border px-5 py-4">
              <h2
                id="add-feed-dialog-title"
                className="text-base font-semibold tracking-tight"
              >
                Add Feed
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Enter an RSS or Atom Feed URL. Title and description are
                auto-populated from the Feed if left blank.
              </p>
            </div>

            <form
              noValidate
              className="space-y-4 p-5"
              onSubmit={handleAddFeed}
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="add-feed-url"
                  className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
                >
                  Feed URL
                </label>
                <input
                  id="add-feed-url"
                  name="url"
                  type="url"
                  value={addUrl}
                  onChange={(e) => setAddUrl(e.target.value)}
                  placeholder="https://example.com/feed.xml"
                  disabled={isAdding}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="add-feed-title"
                  className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
                >
                  Custom Title (Optional)
                </label>
                <input
                  id="add-feed-title"
                  name="title"
                  type="text"
                  value={addTitle}
                  onChange={(e) => setAddTitle(e.target.value)}
                  placeholder="Auto-detected if blank"
                  disabled={isAdding}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="add-feed-description"
                  className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
                >
                  Description (Optional)
                </label>
                <input
                  id="add-feed-description"
                  name="description"
                  type="text"
                  value={addDescription}
                  onChange={(e) => setAddDescription(e.target.value)}
                  placeholder="Auto-detected if blank"
                  disabled={isAdding}
                  className={INPUT_CLASS}
                />
              </div>

              {addError && (
                <p
                  role="alert"
                  className="border border-destructive/50 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                >
                  {addError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeAddDialog}
                  disabled={isAdding}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isAdding}>
                  <Plus className="h-4 w-4" />
                  {isAdding ? 'Adding Feed...' : 'Add Feed'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingFeed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-feed-dialog-title"
            className="w-full max-w-lg rounded-none border border-border bg-card text-card-foreground shadow-lg"
          >
            <div className="border-b border-border px-5 py-4">
              <h2
                id="edit-feed-dialog-title"
                className="text-base font-semibold tracking-tight"
              >
                Edit Feed
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Update the Feed title, URL, or description. Changing the URL
                re-validates the RSS or Atom feed.
              </p>
            </div>

            <form
              noValidate
              className="space-y-4 p-5"
              onSubmit={handleSaveEdit}
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="edit-feed-title"
                  className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
                >
                  Title
                </label>
                <input
                  id="edit-feed-title"
                  name="title"
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  disabled={isSavingEdit}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="edit-feed-url"
                  className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
                >
                  Feed URL
                </label>
                <input
                  id="edit-feed-url"
                  name="url"
                  type="url"
                  value={editUrl}
                  onChange={(e) => setEditUrl(e.target.value)}
                  disabled={isSavingEdit}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="edit-feed-description"
                  className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
                >
                  Description
                </label>
                <input
                  id="edit-feed-description"
                  name="description"
                  type="text"
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  disabled={isSavingEdit}
                  className={INPUT_CLASS}
                />
              </div>

              {editError && (
                <p
                  role="alert"
                  className="border border-destructive/50 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                >
                  {editError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeEditDialog}
                  disabled={isSavingEdit}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isSavingEdit}>
                  {isSavingEdit ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deletingFeed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-feed-dialog-title"
            className="w-full max-w-md rounded-none border border-border bg-card text-card-foreground shadow-lg"
          >
            <div className="border-b border-border px-5 py-4">
              <h2
                id="delete-feed-dialog-title"
                className="text-base font-semibold tracking-tight text-destructive"
              >
                Delete Feed
              </h2>
            </div>

            <div className="space-y-4 p-5">
              <p className="text-sm text-foreground">
                Are you sure you want to delete{' '}
                <span className="font-semibold">{deletingFeed.title}</span>?
              </p>
              <p className="border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                This action cannot be undone. All collected Articles and Fetch
                Runs associated with this Feed will be permanently removed.
              </p>

              {deleteError && (
                <p
                  role="alert"
                  className="border border-destructive/50 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                >
                  {deleteError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeDeleteDialog}
                  disabled={isDeleting}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  onClick={handleConfirmDelete}
                  disabled={isDeleting}
                >
                  {isDeleting ? 'Deleting...' : 'Delete Feed'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
