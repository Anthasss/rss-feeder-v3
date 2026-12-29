import * as React from 'react'
import { showErrorToast } from '@/components/error-toast'
import { Button } from '@/components/ui/button'
import { DialogShell } from '@/components/ui/dialog-shell'
import { getErrorMessage } from '@/lib/error'
import {
  MAX_PERSONA_DESCRIPTION_LENGTH,
  validatePersonaDescription,
} from '@/lib/persona-errors'
import { useDialogEscape } from '@/hooks/use-dialog-escape'

interface PersonaDescriptionDialogProps {
  open: boolean
  onClose: () => void
  idPrefix: string
  title: string
  subtitle: string
  submitLabel: string
  submittingLabel: string
  fallbackErrorMessage: string
  initialDescription?: string
  submitIcon?: React.ReactNode
  onSubmit: (description: string) => Promise<void>
}

/**
 * Shared modal form for creating or editing a Persona writing-style description,
 * owning local form state, validation, submission guard, and Escape dismissal.
 */
export function PersonaDescriptionDialog({
  open,
  onClose,
  idPrefix,
  title,
  subtitle,
  submitLabel,
  submittingLabel,
  fallbackErrorMessage,
  initialDescription = '',
  submitIcon,
  onSubmit,
}: PersonaDescriptionDialogProps) {
  const [description, setDescription] = React.useState(initialDescription)
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  const titleId = `${idPrefix}-dialog-title`
  const descriptionId = `${idPrefix}-description`
  const errorToastId = `${idPrefix}-error`

  const handleClose = React.useCallback(() => {
    if (isSubmitting) return
    onClose()
  }, [isSubmitting, onClose])

  React.useEffect(() => {
    if (open) {
      setDescription(initialDescription)
    }
  }, [open, initialDescription])

  useDialogEscape(open, isSubmitting, handleClose)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const validationError = validatePersonaDescription(description)
    if (validationError) {
      showErrorToast(validationError, { id: errorToastId })
      return
    }

    setIsSubmitting(true)
    try {
      await onSubmit(description.trim())
      onClose()
    } catch (error) {
      showErrorToast(getErrorMessage(error, fallbackErrorMessage), {
        id: errorToastId,
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!open) return null

  const trimmedLength = description.trim().length

  return (
    <DialogShell labelledBy={titleId} onBackdropClick={handleClose}>
      <div className="border-b border-border px-5 py-4">
        <h2 id={titleId} className="text-base font-semibold tracking-tight">
          {title}
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>
      </div>

      <form noValidate className="space-y-4 p-5" onSubmit={handleSubmit}>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={descriptionId}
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
            id={descriptionId}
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
            {submitIcon}
            {isSubmitting ? submittingLabel : submitLabel}
          </Button>
        </div>
      </form>
    </DialogShell>
  )
}
