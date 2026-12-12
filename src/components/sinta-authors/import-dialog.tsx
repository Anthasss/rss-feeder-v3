import * as React from 'react'
import { Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DialogShell } from '@/components/ui/dialog-shell'
import { Input } from '@/components/ui/input'
import { getErrorMessage } from '@/lib/error'
import { importSintaAuthorsFn } from '@/server/sinta-authors'
import type { ImportSintaAuthorsResult, SintaImport } from '@/server/sinta-authors-core'

interface ImportDialogProps {
  open: boolean
  onClose: () => void
  onImported: (result: ImportSintaAuthorsResult) => void
  lastImport?: SintaImport | null
}

/**
 * Modal dialog for importing SINTA authors from a CSV file.
 */
export function ImportDialog({ open, onClose, onImported, lastImport }: ImportDialogProps) {
  const [file, setFile] = React.useState<File | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  const resetForm = React.useCallback(() => {
    setFile(null)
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

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!file) {
      setError('Please select a CSV file.')
      return
    }

    setError(null)
    setIsSubmitting(true)

    try {
      const formData = new FormData()
      formData.append('file', file)
     
      const result = await importSintaAuthorsFn({ data: formData })
      onImported(result)
      resetForm()
      onClose()
    } catch (err) {
      setError(
        getErrorMessage(err, 'Unable to import CSV file. Please ensure it is a valid SINTA authors CSV.'),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!open) return null

  return (
    <DialogShell
      labelledBy="import-sinta-authors-dialog-title"
      onBackdropClick={handleClose}
    >
      <div className="border-b border-border px-5 py-4">
        <h2
          id="import-sinta-authors-dialog-title"
          className="text-base font-semibold tracking-tight"
        >
          Import SINTA Authors
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Upload a CSV file with author details. Existing authors will be replaced.
        </p>
      </div>

      {lastImport && (
        <div
          role="alert"
          className="border border-primary/10 px-4 py-3 text-sm text-primary"
        >
          <div className="flex items-center gap-2">
            <span className="font-medium">Last imported:</span>
            <span>
              {lastImport.rowCount} rows at{' '}
              {lastImport.importedAt
                ? new Date(lastImport.importedAt).toLocaleString()
                : 'unknown time'}
            </span>
          </div>
        </div>
      )}

      <form noValidate className="space-y-4 p-5" onSubmit={handleSubmit}>
        <div className="space-y-1.5">
          <label
            htmlFor="sinta-authors-file"
            className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
          >
            CSV File
          </label>
          <Input
            id="sinta-authors-file"
            type="file"
            accept=".csv"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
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
          <Button type="submit" disabled={isSubmitting || !file}>
            <Upload className="mr-2 h-4 w-4" />
            {isSubmitting ? 'Importing...' : 'Import'}
          </Button>
        </div>
      </form>
    </DialogShell>
  )
}