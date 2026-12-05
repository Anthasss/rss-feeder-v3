import * as React from 'react'
import { Button } from '@/components/ui/button'
import type { Feed } from '@/db/schema'
import { getErrorMessage } from '@/lib/error'
import { deleteFeedFn } from '@/server/feeds'

interface DeleteFeedDialogProps {
  feed: Feed | null
  onClose: () => void
  onDeleted: (feedId: number) => void
}

/**
 * Confirmation modal dialog for permanently deleting a Feed and its associated
 * Articles and Fetch Runs, owning deletion state and `deleteFeedFn` call.
 */
export function DeleteFeedDialog({
  feed,
  onClose,
  onDeleted,
}: DeleteFeedDialogProps) {
  const [error, setError] = React.useState<string | null>(null)
  const [isDeleting, setIsDeleting] = React.useState(false)

  React.useEffect(() => {
    if (!feed) return
    setError(null)
  }, [feed])

  function handleClose() {
    if (isDeleting) return
    setError(null)
    onClose()
  }

  async function handleConfirmDelete() {
    if (!feed) return
    setError(null)
    setIsDeleting(true)
    try {
      await deleteFeedFn({ data: { id: feed.id } })
      onDeleted(feed.id)
      onClose()
    } catch (err) {
      setError(getErrorMessage(err, `Unable to delete "${feed.title}".`))
    } finally {
      setIsDeleting(false)
    }
  }

  if (!feed) return null

  return (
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
            <span className="font-semibold">{feed.title}</span>?
          </p>
          <p className="border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            This action cannot be undone. All collected Articles and Fetch Runs
            associated with this Feed will be permanently removed.
          </p>

          {error && (
            <p
              role="alert"
              className="border border-destructive/50 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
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
  )
}
