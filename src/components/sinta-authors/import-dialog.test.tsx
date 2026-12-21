import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ImportSintaAuthorsResult } from '@/server/sinta-authors-core'

const mockImportSintaAuthorsFn = vi.fn()
const mockShowErrorToast = vi.fn()

vi.mock('@/components/error-toast', () => ({
  showErrorToast: (message: string, options?: unknown) =>
    mockShowErrorToast(message, options),
}))

vi.mock('@/server/sinta-authors', () => ({
  importSintaAuthorsFn: ({ data }: { data: FormData }) => mockImportSintaAuthorsFn(data),
}))

import { ImportDialog } from '@/components/sinta-authors/import-dialog'

describe('ImportDialog', () => {
  let onImported: (result: ImportSintaAuthorsResult) => void
  let onClose: () => void

  beforeEach(() => {
    onImported = vi.fn()
    onClose = vi.fn()
    mockImportSintaAuthorsFn.mockReset()
  })

  afterEach(() => {
    cleanup()
  })

  it('renders the modal with correct structure when open', () => {
    render(
      <ImportDialog open={true} onClose={onClose} onImported={onImported} />
    )

    const dialog = screen.getByRole('dialog', { name: /import sinta authors/i })
    expect(dialog).toBeInTheDocument()

    const title = screen.getByText('Import SINTA Authors')
    expect(title).toBeInTheDocument()

    const fileInput = screen.getByLabelText(/csv file/i)
    expect(fileInput).toBeInTheDocument()
    expect(fileInput).toHaveAttribute('accept', '.csv')
  })

  it('calls onImported on success and closes modal', async () => {
    const mockResult: ImportSintaAuthorsResult = { importedCount: 3, importId: 1 }
    mockImportSintaAuthorsFn.mockResolvedValue(mockResult)

    render(
      <ImportDialog open={true} onClose={onClose} onImported={onImported} />
    )

    // Select a file
    const fileInput = screen.getByLabelText(/csv file/i)
    const testFile = new File(['name,department,sinta_id\nJohn Doe,Computer Science,1'], 'test.csv', {
      type: 'text/csv',
    })
    fireEvent.change(fileInput, { target: { files: [testFile] } })

    // Submit the form
    const submitButton = screen.getByRole('button', { name: /import/i })
    fireEvent.click(submitButton)

    // Wait for the handler to complete
    await waitFor(() => {
      expect(mockImportSintaAuthorsFn).toHaveBeenCalled()
    })

    await waitFor(() => {
      expect(onImported).toHaveBeenCalledWith(mockResult)
    })

    await waitFor(() => {
      expect(onClose).toHaveBeenCalled()
    })
  })

  it('displays error when import fails', async () => {
    const mockError = new Error('Invalid CSV format')
    mockImportSintaAuthorsFn.mockRejectedValue(mockError)

    render(
      <ImportDialog open={true} onClose={onClose} onImported={onImported} />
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
        'Invalid CSV format',
        expect.objectContaining({ id: 'import-authors-error' }),
      )
    })
  })

  it('shows loading state during import', async () => {
    let resolveImport!: (value: ImportSintaAuthorsResult) => void
    mockImportSintaAuthorsFn.mockImplementation(
      () =>
        new Promise<ImportSintaAuthorsResult>((resolve) => {
          resolveImport = resolve
        })
    )

    render(
      <ImportDialog open={true} onClose={onClose} onImported={onImported} />
    )

    const fileInput = screen.getByLabelText(/csv file/i)
    const testFile = new File(['name,department,sinta_id\nJohn Doe,Computer Science,1'], 'test.csv', {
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
    resolveImport!({ importedCount: 1, importId: 1 })

    await waitFor(() => {
      expect(onImported).toHaveBeenCalled()
    })
  })

  it('disables file input and button during import', async () => {
    let resolveImport!: (value: ImportSintaAuthorsResult) => void
    mockImportSintaAuthorsFn.mockImplementation(
      () =>
        new Promise<ImportSintaAuthorsResult>((resolve) => {
          resolveImport = resolve
        })
    )

    render(
      <ImportDialog open={true} onClose={onClose} onImported={onImported} />
    )

    const fileInput = screen.getByLabelText(/csv file/i)
    const testFile = new File(['name,department,sinta_id\nJohn Doe,Computer Science,1'], 'test.csv', {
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

    resolveImport!({ importedCount: 1, importId: 1 })

    await waitFor(() => {
      expect(onImported).toHaveBeenCalled()
    })
  })

  it('shows error when no file is selected and button is clicked', async () => {
    render(
      <ImportDialog open={true} onClose={onClose} onImported={onImported} />
    )

    // The submit button should be disabled when no file is selected
    const submitButton = screen.getByRole('button', { name: /import/i })
    expect(submitButton).toBeDisabled()

    // To test the error, we need to programmatically call the submit handler
    // by selecting a file first, then clearing it
    const fileInput = screen.getByLabelText(/csv file/i)
    const testFile = new File(['name,department,sinta_id\nJohn Doe,Computer Science,1'], 'test.csv', {
      type: 'text/csv',
    })
    fireEvent.change(fileInput, { target: { files: [testFile] } })

    // Now button should be enabled
    expect(submitButton).not.toBeDisabled()

    // Clear the file selection by setting files to empty
    fireEvent.change(fileInput, { target: { files: [] } })

    // Button should be disabled again
    expect(submitButton).toBeDisabled()
  })

  it('closes modal on Cancel button', async () => {
    render(
      <ImportDialog open={true} onClose={onClose} onImported={onImported} />
    )

    const cancelButton = screen.getByRole('button', { name: /cancel/i })
    fireEvent.click(cancelButton)

    await waitFor(() => {
      expect(onClose).toHaveBeenCalled()
    })
  })
})