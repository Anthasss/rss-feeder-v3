import '@testing-library/jest-dom/vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ManualSaranRecord } from '@/server/saran-core'

const mockDeleteSaranFn = vi.fn()
const mockShowErrorToast = vi.fn()

vi.mock('@/components/error-toast', () => ({
  showErrorToast: (message: string, options?: unknown) =>
    mockShowErrorToast(message, options),
}))

vi.mock('@/server/saran', () => ({
  deleteSaranFn: (args: unknown) => mockDeleteSaranFn(args),
}))

import { DeleteSaranDialog } from './delete-saran-dialog'

function makeItem(overrides: Partial<ManualSaranRecord> = {}): ManualSaranRecord {
  return {
    id: 500,
    saran: 'Warga minta penerangan jalan diperbaiki.',
    createdAt: new Date('2026-11-15T10:30:00.000Z'),
    ...overrides,
  }
}

function renderDialog(
  items: ManualSaranRecord[],
  handlers: { onClose?: () => void; onDeleted?: (result: unknown) => void } = {},
) {
  const onClose = handlers.onClose ?? vi.fn()
  const onDeleted = handlers.onDeleted ?? vi.fn()
  render(
    <DeleteSaranDialog
      items={items}
      onClose={onClose}
      onDeleted={onDeleted}
    />,
  )
  return { onClose, onDeleted }
}

describe('DeleteSaranDialog', () => {
  beforeEach(() => {
    mockDeleteSaranFn.mockReset()
  })

  afterEach(() => {
    cleanup()
  })

  it('renders nothing when there is nothing to delete', () => {
    renderDialog([])

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows the count, the Saran preview, and the irreversible warning for one item', () => {
    renderDialog([makeItem({ saran: 'Warga minta lampu jalan diperbaiki.' })])

    const dialog = screen.getByRole('dialog', { name: /delete saran/i })
    expect(dialog).toHaveTextContent('1 Saran')
    expect(dialog).toHaveTextContent('Warga minta lampu jalan diperbaiki.')
    expect(dialog).toHaveTextContent(/cannot be undone/i)
  })

  it('previews the first Saran and summarizes the rest for many items', () => {
    renderDialog([
      makeItem({ id: 1, saran: 'Saran pertama.' }),
      makeItem({ id: 2, saran: 'Saran kedua.' }),
      makeItem({ id: 3, saran: 'Saran ketiga.' }),
    ])

    const dialog = screen.getByRole('dialog', { name: /delete saran/i })
    expect(dialog).toHaveTextContent('3 Saran')
    expect(dialog).toHaveTextContent('Saran pertama.')
    expect(dialog).toHaveTextContent('+2 more')
    expect(dialog).not.toHaveTextContent('Saran kedua.')
  })

  it('truncates a long preview instead of echoing the whole Saran', () => {
    const longSaran = 'A'.repeat(200)
    renderDialog([makeItem({ saran: longSaran })])

    const dialog = screen.getByRole('dialog', { name: /delete saran/i })
    expect(dialog).toHaveTextContent(`${'A'.repeat(79)}…`)
    expect(dialog).not.toHaveTextContent(longSaran)
  })

  it('cancels without deleting', () => {
    const { onClose } = renderDialog([makeItem()])

    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: /cancel/i,
      }),
    )

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(mockDeleteSaranFn).not.toHaveBeenCalled()
  })

  it('deletes every item in one request and reports the result', async () => {
    const result = { deletedIds: [1, 3], missingIds: [2] }
    mockDeleteSaranFn.mockResolvedValue(result)
    const { onClose, onDeleted } = renderDialog([
      makeItem({ id: 1 }),
      makeItem({ id: 2 }),
      makeItem({ id: 3 }),
    ])

    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: /delete 3 saran/i,
      }),
    )

    await waitFor(() => {
      expect(mockDeleteSaranFn).toHaveBeenCalledWith({
        data: { ids: [1, 2, 3] },
      })
    })
    await waitFor(() => {
      expect(onDeleted).toHaveBeenCalledWith(result)
      expect(onClose).toHaveBeenCalledTimes(1)
    })
  })

  it('disables both buttons and shows a deleting state while the request is in flight', async () => {
    let resolveDelete: (value: unknown) => void = () => {}
    mockDeleteSaranFn.mockReturnValue(
      new Promise((resolve) => {
        resolveDelete = resolve
      }),
    )
    renderDialog([makeItem()])

    const dialog = screen.getByRole('dialog')
    fireEvent.click(
      within(dialog).getByRole('button', { name: /delete saran/i }),
    )

    const deleting = await within(dialog).findByRole('button', {
      name: /deleting/i,
    })
    expect(deleting).toBeDisabled()
    expect(
      within(dialog).getByRole('button', { name: /cancel/i }),
    ).toBeDisabled()

    resolveDelete({ deletedIds: [500], missingIds: [] })
    await waitFor(() => {
      expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument()
    })
  })

  it('resets the error and focuses Cancel when reopened for the same item after a failure', async () => {
    mockDeleteSaranFn.mockRejectedValue(new Error('Saran deletion failed'))
    const item = makeItem()
    const { rerender } = render(
      <DeleteSaranDialog items={[item]} onClose={vi.fn()} onDeleted={vi.fn()} />,
    )

    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: /delete saran/i,
      }),
    )
    await waitFor(() => {
      expect(mockShowErrorToast).toHaveBeenCalledWith(
        'Saran deletion failed',
        expect.objectContaining({ id: 'delete-saran-error' }),
      )
    })

    // Reopening hands the dialog a new items array for the same row.
    rerender(
      <DeleteSaranDialog items={[item]} onClose={vi.fn()} onDeleted={vi.fn()} />,
    )

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(
      within(screen.getByRole('dialog')).getByRole('button', { name: /cancel/i }),
    ).toHaveFocus()
  })

  it('shows the request failure inline and keeps the dialog open', async () => {
    mockDeleteSaranFn.mockRejectedValue(new Error('Saran deletion failed'))
    const { onClose, onDeleted } = renderDialog([makeItem()])

    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: /delete saran/i,
      }),
    )

    await waitFor(() => {
      expect(mockShowErrorToast).toHaveBeenCalledWith(
        'Saran deletion failed',
        expect.objectContaining({ id: 'delete-saran-error' }),
      )
    })
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
    expect(onDeleted).not.toHaveBeenCalled()
  })
})
