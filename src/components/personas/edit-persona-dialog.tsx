import * as React from 'react'
import { showErrorToast } from '@/components/error-toast'
import { Button } from '@/components/ui/button'
import { DialogShell } from '@/components/ui/dialog-shell'
import type { Persona } from '@/db/schema'
import { getErrorMessage } from '@/lib/error'
import {
  MAX_PERSONA_DESCRIPTION_LENGTH,
  validatePersonaDescription,
} from '@/lib/persona-errors'
import { updatePersonaFn } from '@/server/personas'

interface EditPersonaDialogProps {
  persona: Persona | null
  onClose: () => void
  onUpdated: (persona: Persona) => void
}

/**
 * Modal dialog for editing an existing Persona writing-style description,
 * owning local form state, validation, and `updatePersonaFn` submission.
 */
export function EditPersonaDialog({
  persona,
  onClose,
  onUpdated,
}: EditPersonaDialogProps) {
  const [description, setDescription] = React.useState('')
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  const handleClose = React.useCallback(() => {
    if (isSubmitting) return
    onClose()
  }, [isSubmitting, onClose])

  React.useEffect(() => {
    if (!persona) return
    setDescription(persona.description)
  }, [persona])

  React.useEffect(() => {
    if (!persona) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [persona, isSubmitting, onClose])

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!persona) return

    const validationError = validatePersonaDescription(description)
    if (validationError) {
      showErrorToast(validationError, { id: 'edit-persona-error' })
      return
    }

    setIsSubmitting(true)

    try {
      const updated = await updatePersonaFn({
        data: {
          id: persona.id,
          description: description.trim(),
        },
      })
      onUpdated(updated)
      onClose()
    } catch (error) {
      showErrorToast(
        getErrorMessage(error, 'Unable to update Persona. Please try again.'),
        { id: 'edit-persona-error' },
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!persona) return null

  const trimmedLength = description.trim().length

  return (
    <DialogShell
      labelledBy="edit-persona-dialog-title"
      onBackdropClick={handleClose}
    >
      <div className="border-b border-border px-5 py-4">
        <h2
          id="edit-persona-dialog-title"
          className="text-base font-semibold tracking-tight"
        >
          Edit Persona
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Update this Indonesian writing-style description in the Persona
          catalog.
        </p>
      </div>

      <form noValidate className="space-y-4 p-5" onSubmit={handleSubmit}>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="edit-persona-description"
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
            id="edit-persona-description"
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
            {isSubmitting ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </form>
    </DialogShell>
  )
}
