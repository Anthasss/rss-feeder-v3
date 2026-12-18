import * as React from 'react'
import { Button } from '@/components/ui/button'
import { DialogShell } from '@/components/ui/dialog-shell'
import { getErrorMessage } from '@/lib/error'
import { deleteSaranFn } from '@/server/saran'
import type { ManualSaranRecord } from '@/server/saran-core'

interface DeleteSaranDialogProps {
  saran: ManualSaranRecord | null
  onClose: () => void
  onDeleted: (saranId: number) => void
}

/**
 * Confirmation modal dialog for permanently deleting a Manual Saran, owning
 * deletion state and the `deleteSaranFn` call.
 */
export function DeleteSaranDialog({
  saran,
  onClose,
  onDeleted,
}: DeleteSaranDialogProps) {
  const [error, setError] = React.useState<string | null>(null)
  const [isDeleting, setIsDeleting] = React.useState(false)
  const cancelButtonRef = React.useRef<HTMLButtonElement>(null)

  React.useEffect(() => {
    if (!saran) return
    setError(null)
    cancelButtonRef.current?.focus()
  }, [saran])

  React.useEffect(() => {
    if (!saran) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape' || isDeleting) return
      event.preventDefault()
      setError(null)
      onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [saran, isDeleting, onClose])

  function handleClose() {
    if (isDeleting) return
    setError(null)
    onClose()
  }

  async function handleConfirmDelete() {
    if (!saran) return
    setError(null)
    setIsDeleting(true)
    try {
      await deleteSaranFn({ data: { id: saran.id } })
      onDeleted(saran.id)
      onClose()
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to delete this Saran.'))
    } finally {
      setIsDeleting(false)
    }
  }

  if (!saran) return null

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
          Are you sure you want to delete this Saran?
        </p>
        <p className="whitespace-pre-wrap break-words border border-border bg-muted/30 px-3 py-2 text-sm text-foreground">
          {saran.saran}
        </p>
        <p className="border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          This action cannot be undone. The Saran will be permanently removed.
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
            {isDeleting ? 'Deleting...' : 'Delete Saran'}
          </Button>
        </div>
      </div>
    </DialogShell>
  )
}
