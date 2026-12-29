import * as React from 'react'
import { showErrorToast } from '@/components/error-toast'
import { Button } from '@/components/ui/button'
import { DialogShell } from '@/components/ui/dialog-shell'
import type { Persona } from '@/db/schema'
import { getErrorMessage } from '@/lib/error'
import { deletePersonaFn } from '@/server/personas'

interface DeletePersonaDialogProps {
  persona: Persona | null
  onClose: () => void
  onDeleted: (personaId: number) => void
}

/**
 * Confirmation modal dialog for deleting a Persona from the catalog, owning
 * deletion state and the `deletePersonaFn` call.
 */
export function DeletePersonaDialog({
  persona,
  onClose,
  onDeleted,
}: DeletePersonaDialogProps) {
  const [isDeleting, setIsDeleting] = React.useState(false)

  const handleClose = React.useCallback(() => {
    if (isDeleting) return
    onClose()
  }, [isDeleting, onClose])

  React.useEffect(() => {
    if (!persona) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isDeleting) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [persona, isDeleting, onClose])

  async function handleConfirmDelete() {
    if (!persona) return
    setIsDeleting(true)
    try {
      await deletePersonaFn({ data: { id: persona.id } })
      onDeleted(persona.id)
      onClose()
    } catch (err) {
      showErrorToast(
        getErrorMessage(err, 'Unable to delete Persona. Please try again.'),
        { id: 'delete-persona-error' },
      )
    } finally {
      setIsDeleting(false)
    }
  }

  if (!persona) return null

  return (
    <DialogShell
      labelledBy="delete-persona-dialog-title"
      maxWidthClassName="max-w-md"
      onBackdropClick={handleClose}
    >
      <div className="border-b border-border px-5 py-4">
        <h2
          id="delete-persona-dialog-title"
          className="text-base font-semibold tracking-tight text-destructive"
        >
          Delete Persona
        </h2>
      </div>

      <div className="space-y-4 p-5">
        <p className="text-sm text-foreground">
          Are you sure you want to delete this Persona?
        </p>
        <blockquote className="border border-border bg-secondary/40 px-3 py-2 text-sm text-foreground">
          {persona.description}
        </blockquote>
        <p className="border border-border bg-secondary/30 px-3 py-2 text-xs text-muted-foreground">
          Deletion only removes this Persona from future Saran generation.
          Existing Generated Saran and their recorded persona text remain
          unchanged.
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
            {isDeleting ? 'Deleting...' : 'Delete Persona'}
          </Button>
        </div>
      </div>
    </DialogShell>
  )
}
