import * as React from 'react'
import { showErrorToast } from '@/components/error-toast'
import { Button } from '@/components/ui/button'
import { DialogShell } from '@/components/ui/dialog-shell'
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
  const [isDeleting, setIsDeleting] = React.useState(false)

  function handleClose() {
    if (isDeleting) return
    onClose()
  }

  async function handleConfirmDelete() {
    if (!feed) return
    setIsDeleting(true)
    try {
      await deleteFeedFn({ data: { id: feed.id } })
      onDeleted(feed.id)
      onClose()
    } catch (err) {
      showErrorToast(getErrorMessage(err, `Unable to delete "${feed.title}".`), {
        id: 'delete-feed-error',
      })
    } finally {
      setIsDeleting(false)
    }
  }

  if (!feed) return null

  return (
    <DialogShell
      labelledBy="delete-feed-dialog-title"
      maxWidthClassName="max-w-md"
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
    </DialogShell>
  )
}
