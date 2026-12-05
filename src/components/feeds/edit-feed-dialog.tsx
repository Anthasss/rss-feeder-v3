import * as React from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { Feed } from '@/db/schema'
import { getErrorMessage } from '@/lib/error'
import { validateHttpUrl } from '@/lib/http-url'
import { updateFeedFn } from '@/server/feeds'

interface EditFeedDialogProps {
  feed: Feed | null
  onClose: () => void
  onUpdated: (feed: Feed) => void
}

/**
 * Modal dialog for editing an existing Feed's title, URL, or description,
 * owning local form state, validation, and `updateFeedFn` submission.
 */
export function EditFeedDialog({
  feed,
  onClose,
  onUpdated,
}: EditFeedDialogProps) {
  const [title, setTitle] = React.useState('')
  const [url, setUrl] = React.useState('')
  const [description, setDescription] = React.useState('')
  const [error, setError] = React.useState<string | null>(null)
  const [isSaving, setIsSaving] = React.useState(false)

  React.useEffect(() => {
    if (!feed) return
    setTitle(feed.title)
    setUrl(feed.url)
    setDescription(feed.description ?? '')
    setError(null)
  }, [feed])

  function handleClose() {
    if (isSaving) return
    setError(null)
    onClose()
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!feed) return

    const urlError = validateHttpUrl(url)
    if (urlError) {
      setError(urlError)
      return
    }

    const trimmedTitle = title.trim()
    if (!trimmedTitle && url.trim() === feed.url) {
      setError('Feed title is required.')
      return
    }

    setError(null)
    setIsSaving(true)

    try {
      const trimmedDescription = description.trim()
      const updated = await updateFeedFn({
        data: {
          id: feed.id,
          url: url.trim(),
          title: trimmedTitle ? trimmedTitle : null,
          description: trimmedDescription ? trimmedDescription : null,
        },
      })
      onUpdated(updated)
      onClose()
    } catch (err) {
      setError(
        getErrorMessage(err, 'Unable to update Feed. Please check your input.'),
      )
    } finally {
      setIsSaving(false)
    }
  }

  if (!feed) return null

  return (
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

        <form noValidate className="space-y-4 p-5" onSubmit={handleSubmit}>
          <div className="space-y-1.5">
            <label
              htmlFor="edit-feed-title"
              className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
            >
              Title
            </label>
            <Input
              id="edit-feed-title"
              name="title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={isSaving}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="edit-feed-url"
              className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
            >
              Feed URL
            </label>
            <Input
              id="edit-feed-url"
              name="url"
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              disabled={isSaving}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="edit-feed-description"
              className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
            >
              Description
            </label>
            <Input
              id="edit-feed-description"
              name="description"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isSaving}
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
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
