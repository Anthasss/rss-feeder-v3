import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ImportSintaPublicationsResult, SintaPublicationImport } from '@/server/sinta-authors-core'

const mockImportSintaPublicationsFn = vi.fn()
const mockShowErrorToast = vi.fn()

vi.mock('@/components/error-toast', () => ({
  showErrorToast: (message: string, options?: unknown) =>
    mockShowErrorToast(message, options),
}))

vi.mock('@/server/sinta-authors', () => ({
  importSintaPublicationsFn: ({ data }: { data: FormData }) => mockImportSintaPublicationsFn(data),
}))

import { ImportPublicationsDialog } from '@/components/sinta-authors/import-publications-dialog'

describe('ImportPublicationsDialog', () => {
  let onImported: (result: ImportSintaPublicationsResult) => void
  let onClose: () => void
  let lastPublicationImport: SintaPublicationImport | null

  beforeEach(() => {
    onImported = vi.fn()
    onClose = vi.fn()
    lastPublicationImport = {
      id: 1,
      rowCount: 50,
      status: 'success',
      errorMessage: null,
      importedAt: new Date('2026-03-15T10:30:00.000Z'),
    }
    mockImportSintaPublicationsFn.mockReset()
  })

  afterEach(() => {
    cleanup()
  })

  it('renders the modal with correct structure when open', () => {
    render(
      <ImportPublicationsDialog open={true} onClose={onClose} onImported={onImported} lastPublicationImport={lastPublicationImport} />
    )

    const dialog = screen.getByRole('dialog', { name: /import sinta publications/i })
    expect(dialog).toBeInTheDocument()

    const title = screen.getByText('Import SINTA Publications')
    expect(title).toBeInTheDocument()

    const fileInput = screen.getByLabelText(/csv file/i)
    expect(fileInput).toBeInTheDocument()
    expect(fileInput).toHaveAttribute('accept', '.csv')
  })

  it('displays last publication import preview when lastPublicationImport is provided', () => {
    render(
      <ImportPublicationsDialog open={true} onClose={onClose} onImported={onImported} lastPublicationImport={lastPublicationImport} />
    )

    expect(screen.getByText(/last publications import:/i)).toBeInTheDocument()
    expect(screen.getByText(/50 rows/)).toBeInTheDocument()
    expect(screen.getByText(/2026/)).toBeInTheDocument()
  })

  it('does not display last publication import preview when lastPublicationImport is null', () => {
    render(
      <ImportPublicationsDialog open={true} onClose={onClose} onImported={onImported} lastPublicationImport={null} />
    )

    expect(screen.queryByText(/last publications import:/i)).not.toBeInTheDocument()
  })

  it('calls onImported on success and closes modal', async () => {
    const mockResult: ImportSintaPublicationsResult = { importedCount: 10, importId: 1, skippedCount: 5 }
    mockImportSintaPublicationsFn.mockResolvedValue(mockResult)

    render(
      <ImportPublicationsDialog open={true} onClose={onClose} onImported={onImported} lastPublicationImport={lastPublicationImport} />
    )

    // Select a file
    const fileInput = screen.getByLabelText(/csv file/i)
    const testFile = new File(['sinta_id,author,title\n1001,John Doe,Test Publication'], 'test.csv', {
      type: 'text/csv',
    })
    fireEvent.change(fileInput, { target: { files: [testFile] } })

    // Submit the form
    const submitButton = screen.getByRole('button', { name: /import/i })
    fireEvent.click(submitButton)

    // Wait for the handler to complete
    await waitFor(() => {
      expect(mockImportSintaPublicationsFn).toHaveBeenCalled()
    })

    await waitFor(() => {
      expect(onImported).toHaveBeenCalledWith(mockResult)
    })

    await waitFor(() => {
      expect(onClose).toHaveBeenCalled()
    })
  })

  it('displays error when import fails', async () => {
    const mockError = new Error('File too large')
    mockImportSintaPublicationsFn.mockRejectedValue(mockError)

    render(
      <ImportPublicationsDialog open={true} onClose={onClose} onImported={onImported} lastPublicationImport={lastPublicationImport} />
    )

    const fileInput = screen.getByLabelText(/csv file/i)
    const testFile = new File(['invalid content'], 'invalid.txt', {
      type: 'text/plain',
    })
    fireEvent.change(fileInput, { target: { files: [testFile] } })

    const submitButton = screen.getByRole('button', { name: /import/i })
    fireEvent.click(submitButton)

    await waitFor(() => {
      expect(mockShowErrorToast).toHaveBeenCalledWith(
        'File too large',
        expect.objectContaining({ id: 'import-publications-error' }),
      )
    })
  })

  it('shows loading state during import', async () => {
    let resolveImport!: (value: ImportSintaPublicationsResult) => void
    mockImportSintaPublicationsFn.mockImplementation(
      () =>
        new Promise<ImportSintaPublicationsResult>((resolve) => {
          resolveImport = resolve
        })
    )

    render(
      <ImportPublicationsDialog open={true} onClose={onClose} onImported={onImported} lastPublicationImport={lastPublicationImport} />
    )

    const fileInput = screen.getByLabelText(/csv file/i)
    const testFile = new File(['sinta_id,author,title\n1001,John Doe,Test Publication'], 'test.csv', {
      type: 'text/csv',
    })
    fireEvent.change(fileInput, { target: { files: [testFile] } })

    const submitButton = screen.getByRole('button', { name: /import/i })
    fireEvent.click(submitButton)

    // During import, button should show "Importing..."
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /importing.../i })).toBeInTheDocument()
    })

    // Resolve the import
    resolveImport!({ importedCount: 1, importId: 1, skippedCount: 0 })

    await waitFor(() => {
      expect(onImported).toHaveBeenCalled()
    })
  })

  it('disables file input and button during import', async () => {
    let resolveImport!: (value: ImportSintaPublicationsResult) => void
    mockImportSintaPublicationsFn.mockImplementation(
      () =>
        new Promise<ImportSintaPublicationsResult>((resolve) => {
          resolveImport = resolve
        })
    )

    render(
      <ImportPublicationsDialog open={true} onClose={onClose} onImported={onImported} lastPublicationImport={lastPublicationImport} />
    )

    const fileInput = screen.getByLabelText(/csv file/i)
    const testFile = new File(['sinta_id,author,title\n1001,John Doe,Test Publication'], 'test.csv', {
      type: 'text/csv',
    })
    fireEvent.change(fileInput, { target: { files: [testFile] } })

    const submitButton = screen.getByRole('button', { name: /import/i })
    fireEvent.click(submitButton)

    // During import, file input and submit button should be disabled
    await waitFor(() => {
      expect(fileInput).toBeDisabled()
    })
    await waitFor(() => {
      expect(submitButton).toBeDisabled()
    })

    resolveImport!({ importedCount: 1, importId: 1, skippedCount: 0 })

    await waitFor(() => {
      expect(onImported).toHaveBeenCalled()
    })
  })

  it('closes modal on Cancel button', async () => {
    render(
      <ImportPublicationsDialog open={true} onClose={onClose} onImported={onImported} lastPublicationImport={lastPublicationImport} />
    )

    const cancelButton = screen.getByRole('button', { name: /cancel/i })
    fireEvent.click(cancelButton)

    await waitFor(() => {
      expect(onClose).toHaveBeenCalled()
    })
  })
})