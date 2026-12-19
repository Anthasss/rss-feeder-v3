import * as React from 'react'
import { Button } from '@/components/ui/button'
import { DialogShell } from '@/components/ui/dialog-shell'
import { getErrorMessage } from '@/lib/error'
import { deleteSaranFn } from '@/server/saran'
import type {
  ManualSaranRecord,
  SaranDeleteResult,
} from '@/server/saran-core'

const PREVIEW_MAX_LENGTH = 80

interface DeleteSaranDialogProps {
  items: ManualSaranRecord[]
  onClose: () => void
  onDeleted: (result: SaranDeleteResult) => void
}

function truncatePreview(text: string): string {
  return text.length > PREVIEW_MAX_LENGTH
    ? `${text.slice(0, PREVIEW_MAX_LENGTH - 1)}…`
    : text
}

/**
 * Confirmation modal dialog for permanently deleting one or many Manual Saran,
 * owning deletion state and the `deleteSaranFn` call.
 */
export function DeleteSaranDialog({
  items,
  onClose,
  onDeleted,
}: DeleteSaranDialogProps) {
  const [error, setError] = React.useState<string | null>(null)
  const [isDeleting, setIsDeleting] = React.useState(false)
  const cancelButtonRef = React.useRef<HTMLButtonElement>(null)

  const count = items.length
  const firstItem = items[0]

  React.useEffect(() => {
    if (count === 0) return
    setError(null)
    cancelButtonRef.current?.focus()
  }, [count, firstItem])

  React.useEffect(() => {
    if (count === 0) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape' || isDeleting) return
      event.preventDefault()
      setError(null)
      onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [count, isDeleting, onClose])

  function handleClose() {
    if (isDeleting) return
    setError(null)
    onClose()
  }

  async function handleConfirmDelete() {
    if (count === 0) return
    setError(null)
    setIsDeleting(true)
    try {
      const result = await deleteSaranFn({
        data: { ids: items.map((item) => item.id) },
      })
      onDeleted(result)
      onClose()
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to delete Saran.'))
    } finally {
      setIsDeleting(false)
    }
  }

  if (count === 0 || !firstItem) return null

  const confirmLabel = count === 1 ? 'Delete Saran' : `Delete ${count} Saran`

  return (
    <DialogShell
      labelledBy="delete-saran-dialog-title"
      maxWidthClassName="max-w-md"
    >
      <div className="border-b border-border px-5 py-4">
        <h2
          id="delete-saran-dialog-title"
          className="text-base font-semibold tracking-tight text-destructive"
        >
          Delete Saran
        </h2>
      </div>

      <div className="space-y-4 p-5">
        <p className="text-sm text-foreground">
          Are you sure you want to delete {count} Saran?
        </p>
        <div className="border border-border bg-muted/30 px-3 py-2">
          <p className="whitespace-pre-wrap break-words text-sm text-foreground">
            {truncatePreview(firstItem.saran)}
          </p>
          {count > 1 && (
            <p className="mt-1 text-xs text-muted-foreground">
              +{count - 1} more
            </p>
          )}
        </div>
        <p className="border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          This action cannot be undone.{' '}
          {count === 1
            ? 'The Saran will be permanently removed.'
            : 'These Saran will be permanently removed.'}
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
            ref={cancelButtonRef}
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
            {isDeleting ? 'Deleting...' : confirmLabel}
          </Button>
        </div>
      </div>
    </DialogShell>
  )
}
