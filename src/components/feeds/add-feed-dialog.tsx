import * as React from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { Feed } from '@/db/schema'
import { getErrorMessage } from '@/lib/error'
import { validateHttpUrl } from '@/lib/http-url'
import { createFeedFn } from '@/server/feeds'

interface AddFeedDialogProps {
  open: boolean
  onClose: () => void
  onCreated: (feed: Feed) => void
}

/**
 * Modal dialog for subscribing to a new RSS or Atom Feed, owning local form
 * state, URL validation, and `createFeedFn` submission.
 */
export function AddFeedDialog({ open, onClose, onCreated }: AddFeedDialogProps) {
  const [url, setUrl] = React.useState('')
  const [title, setTitle] = React.useState('')
  const [description, setDescription] = React.useState('')
  const [error, setError] = React.useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  const resetForm = React.useCallback(() => {
    setUrl('')
    setTitle('')
    setDescription('')
    setError(null)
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
    const urlError = validateHttpUrl(url)
    if (urlError) {
      setError(urlError)
      return
    }

    setError(null)
    setIsSubmitting(true)

    try {
      const trimmedTitle = title.trim()
      const trimmedDescription = description.trim()
      const created = await createFeedFn({
        data: {
          url: url.trim(),
          title: trimmedTitle ? trimmedTitle : undefined,
          description: trimmedDescription ? trimmedDescription : undefined,
        },
      })
      onCreated(created)
      resetForm()
      onClose()
    } catch (err) {
      setError(
        getErrorMessage(err, 'Unable to add Feed. Please check the URL.'),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleClose()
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

        <form noValidate className="space-y-4 p-5" onSubmit={handleSubmit}>
          <div className="space-y-1.5">
            <label
              htmlFor="add-feed-url"
              className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
            >
              Feed URL
            </label>
            <Input
              id="add-feed-url"
              name="url"
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com/feed.xml"
              disabled={isSubmitting}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="add-feed-title"
              className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
            >
              Custom Title (Optional)
            </label>
            <Input
              id="add-feed-title"
              name="title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Auto-detected if blank"
              disabled={isSubmitting}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="add-feed-description"
              className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
            >
              Description (Optional)
            </label>
            <Input
              id="add-feed-description"
              name="description"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Auto-detected if blank"
              disabled={isSubmitting}
            />
          </div>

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
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              <Plus className="h-4 w-4" />
              {isSubmitting ? 'Adding Feed...' : 'Add Feed'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
