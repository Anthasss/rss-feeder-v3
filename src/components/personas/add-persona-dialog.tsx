import * as React from 'react'
import { Plus } from 'lucide-react'
import { showErrorToast } from '@/components/error-toast'
import { Button } from '@/components/ui/button'
import { DialogShell } from '@/components/ui/dialog-shell'
import type { Persona } from '@/db/schema'
import { getErrorMessage } from '@/lib/error'
import {
  MAX_PERSONA_DESCRIPTION_LENGTH,
  validatePersonaDescription,
} from '@/lib/persona-errors'
import { createPersonaFn } from '@/server/personas'

interface AddPersonaDialogProps {
  open: boolean
  onClose: () => void
  onCreated: (persona: Persona) => void
}

/**
 * Modal dialog for adding a new Persona writing-style description, owning
 * local form state, validation, and `createPersonaFn` submission.
 */
export function AddPersonaDialog({
  open,
  onClose,
  onCreated,
}: AddPersonaDialogProps) {
  const [description, setDescription] = React.useState('')
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  const resetForm = React.useCallback(() => {
    setDescription('')
  }, [])

  const handleClose = React.useCallback(() => {
    if (isSubmitting) return
    resetForm()
    onClose()
  }, [isSubmitting, onClose, resetForm])

  React.useEffect(() => {
    if (!open) return
    resetForm()
  }, [open, resetForm])

  React.useEffect(() => {
    if (!open) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isSubmitting) {
        resetForm()
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, isSubmitting, onClose, resetForm])

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const validationError = validatePersonaDescription(description)
    if (validationError) {
      showErrorToast(validationError, { id: 'add-persona-error' })
      return
    }

    setIsSubmitting(true)

    try {
      const created = await createPersonaFn({
        data: {
          description: description.trim(),
        },
      })
      onCreated(created)
      resetForm()
      onClose()
    } catch (error) {
      showErrorToast(
        getErrorMessage(error, 'Unable to add Persona. Please try again.'),
        { id: 'add-persona-error' },
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!open) return null

  const trimmedLength = description.trim().length

  return (
    <DialogShell
      labelledBy="add-persona-dialog-title"
      onBackdropClick={handleClose}
    >
      <div className="border-b border-border px-5 py-4">
        <h2
          id="add-persona-dialog-title"
          className="text-base font-semibold tracking-tight"
        >
          Add Persona
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Enter an Indonesian writing-style description to add to the Persona
          catalog.
        </p>
      </div>

      <form noValidate className="space-y-4 p-5" onSubmit={handleSubmit}>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="add-persona-description"
              className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
            >
              Description
            </label>
            <span
              className={`font-mono text-xs ${
                trimmedLength > MAX_PERSONA_DESCRIPTION_LENGTH
                  ? 'text-destructive'
                  : 'text-muted-foreground'
              }`}
            >
              {trimmedLength} / {MAX_PERSONA_DESCRIPTION_LENGTH}
            </span>
          </div>
          <textarea
            id="add-persona-description"
            name="description"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g., mahasiswa yang santai, pakai bahasa sehari-hari"
            disabled={isSubmitting}
            className="flex w-full rounded-none border border-input bg-transparent px-3 py-2 text-sm shadow-xs transition-[color,box-shadow] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          />
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={handleClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            <Plus className="h-4 w-4" />
            {isSubmitting ? 'Adding Persona...' : 'Add Persona'}
          </Button>
        </div>
      </form>
    </DialogShell>
  )
}
