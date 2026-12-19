import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ListSaranResult } from '@/server/saran-core'
import { SaranTable } from './saran-table'

const manualSaran: ListSaranResult = {
  scope: 'manual',
  items: [
    {
      id: 7,
      saran: 'Warga minta penerangan jalan diperbaiki.',
      createdAt: new Date('2026-11-15T10:30:00.000Z'),
    },
  ],
  totalCount: 1,
  page: 1,
  pageSize: 25,
  totalPages: 1,
}

const manualSaranPage: ListSaranResult = {
  ...manualSaran,
  items: [
    manualSaran.items[0]!,
    {
      id: 8,
      saran: 'Warga minta air bersih dialirkan.',
      createdAt: new Date('2026-11-16T08:00:00.000Z'),
    },
  ],
  totalCount: 2,
}

const generatedSaran: ListSaranResult = {
  scope: 'generated',
  items: [
    {
      id: 11,
      articleId: 101,
      articleTitle: 'Warga Desa Oelbubuk Kesulitan Air Bersih',
      articleUrl: 'https://news.example.com/oelbubuk-air-bersih',
      feedId: 1,
      feedTitle: 'Pos Kupang',
      persona: 'mahasiswa yang santai',
      masalah: 'Warga kesulitan air bersih.',
      saran: 'Bangun bak penampung air.',
      buktiKutipan: 'harus berjalan 3 km',
      createdAt: new Date('2026-11-15T10:30:00.000Z'),
    },
  ],
  totalCount: 1,
  page: 1,
  pageSize: 25,
  totalPages: 1,
}

const selectionProps = {
  selectedIds: new Set<number>(),
  onSelectedIdsChange: () => {},
  onClearSelection: () => {},
  onDeleteSelected: () => {},
}

describe('SaranTable', () => {
  afterEach(() => {
    cleanup()
  })

  it('calls onDeleteSaran with the row when the manual Delete action is clicked', () => {
    const onDeleteSaran = vi.fn()

    render(
      <SaranTable
        {...selectionProps}
        saranData={manualSaran}
        isLoading={false}
        isDeleting={false}
        onPageChange={() => {}}
        onDeleteSaran={onDeleteSaran}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /^delete saran: /i }))

    expect(onDeleteSaran).toHaveBeenCalledWith(manualSaran.items[0])
  })

  it('disables the manual Delete action while a deletion is pending', () => {
    render(
      <SaranTable
        {...selectionProps}
        saranData={manualSaran}
        isLoading={false}
        isDeleting
        onPageChange={() => {}}
        onDeleteSaran={() => {}}
      />,
    )

    expect(
      screen.getByRole('button', { name: /^delete saran: /i }),
    ).toBeDisabled()
  })

  it('requires onDeleteSaran so the manual Delete action cannot render without a handler', () => {
    // Compile-time contract: this JSX must not typecheck.
    const renderWithoutHandler = () => (
      // @ts-expect-error onDeleteSaran is required
      <SaranTable
        {...selectionProps}
        saranData={manualSaran}
        isLoading={false}
        isDeleting={false}
        onPageChange={() => {}}
      />
    )

    expect(renderWithoutHandler).toBeTypeOf('function')
  })

  it('renders a labelled row checkbox only in the Manual scope', () => {
    const { unmount } = render(
      <SaranTable
        {...selectionProps}
        saranData={generatedSaran}
        isLoading={false}
        isDeleting={false}
        onPageChange={() => {}}
        onDeleteSaran={() => {}}
      />,
    )

    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
    unmount()

    render(
      <SaranTable
        {...selectionProps}
        saranData={manualSaranPage}
        isLoading={false}
        isDeleting={false}
        onPageChange={() => {}}
        onDeleteSaran={() => {}}
      />,
    )

    expect(
      screen.getByRole('checkbox', {
        name: 'Select Saran: Warga minta penerangan jalan diperbaiki.',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('checkbox', {
        name: 'Select Saran: Warga minta air bersih dialirkan.',
      }),
    ).toBeInTheDocument()
  })

  it('reports the next selection when a row checkbox is toggled', () => {
    const onSelectedIdsChange = vi.fn()

    render(
      <SaranTable
        {...selectionProps}
        saranData={manualSaranPage}
        isLoading={false}
        isDeleting={false}
        selectedIds={new Set([7])}
        onSelectedIdsChange={onSelectedIdsChange}
        onPageChange={() => {}}
        onDeleteSaran={() => {}}
      />,
    )

    fireEvent.click(
      screen.getByRole('checkbox', {
        name: 'Select Saran: Warga minta air bersih dialirkan.',
      }),
    )
    expect(onSelectedIdsChange).toHaveBeenCalledWith(new Set([7, 8]))

    fireEvent.click(
      screen.getByRole('checkbox', {
        name: 'Select Saran: Warga minta penerangan jalan diperbaiki.',
      }),
    )
    expect(onSelectedIdsChange).toHaveBeenLastCalledWith(new Set())
  })

  it('selects every Manual Saran row on the page from the header checkbox', () => {
    const onSelectedIdsChange = vi.fn()

    render(
      <SaranTable
        {...selectionProps}
        saranData={manualSaranPage}
        isLoading={false}
        isDeleting={false}
        selectedIds={new Set()}
        onSelectedIdsChange={onSelectedIdsChange}
        onPageChange={() => {}}
        onDeleteSaran={() => {}}
      />,
    )

    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Select all Saran on this page' }),
    )

    expect(onSelectedIdsChange).toHaveBeenCalledWith(new Set([7, 8]))
  })

  it('clears the selection from the header checkbox when every row is selected', () => {
    const onSelectedIdsChange = vi.fn()

    render(
      <SaranTable
        {...selectionProps}
        saranData={manualSaranPage}
        isLoading={false}
        isDeleting={false}
        selectedIds={new Set([7, 8])}
        onSelectedIdsChange={onSelectedIdsChange}
        onPageChange={() => {}}
        onDeleteSaran={() => {}}
      />,
    )

    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Select all Saran on this page' }),
    )

    expect(onSelectedIdsChange).toHaveBeenCalledWith(new Set())
  })

  it('shows the header checkbox unchecked, indeterminate, and checked as selection changes', () => {
    const baseProps = {
      ...selectionProps,
      saranData: manualSaranPage,
      isLoading: false,
      isDeleting: false,
      onPageChange: () => {},
      onDeleteSaran: () => {},
    }
    const selectAll = () =>
      screen.getByRole('checkbox', { name: 'Select all Saran on this page' })

    const { rerender } = render(
      <SaranTable {...baseProps} selectedIds={new Set()} />,
    )
    expect(selectAll()).not.toBeChecked()
    expect(selectAll()).not.toBePartiallyChecked()

    rerender(<SaranTable {...baseProps} selectedIds={new Set([7])} />)
    expect(selectAll()).toBePartiallyChecked()
    expect(selectAll()).not.toBeChecked()

    rerender(<SaranTable {...baseProps} selectedIds={new Set([7, 8])} />)
    expect(selectAll()).toBeChecked()
    expect(selectAll()).not.toBePartiallyChecked()

    rerender(<SaranTable {...baseProps} selectedIds={new Set()} />)
    expect(selectAll()).not.toBeChecked()
  })

  it('disables the header checkbox while deletion is pending', () => {
    render(
      <SaranTable
        {...selectionProps}
        saranData={manualSaranPage}
        isLoading={false}
        isDeleting
        onPageChange={() => {}}
        onDeleteSaran={() => {}}
      />,
    )

    expect(
      screen.getByRole('checkbox', { name: 'Select all Saran on this page' }),
    ).toBeDisabled()
  })

  it('shows the selection toolbar with the count, Clear, and Delete selected only when rows are selected', () => {
    const onClearSelection = vi.fn()
    const onDeleteSelected = vi.fn()
    const { rerender } = render(
      <SaranTable
        {...selectionProps}
        saranData={manualSaranPage}
        isLoading={false}
        isDeleting={false}
        selectedIds={new Set()}
        onClearSelection={onClearSelection}
        onDeleteSelected={onDeleteSelected}
        onPageChange={() => {}}
        onDeleteSaran={() => {}}
      />,
    )

    expect(screen.queryByText(/selected/i)).not.toBeInTheDocument()

    rerender(
      <SaranTable
        {...selectionProps}
        saranData={manualSaranPage}
        isLoading={false}
        isDeleting={false}
        selectedIds={new Set([7, 8])}
        onClearSelection={onClearSelection}
        onDeleteSelected={onDeleteSelected}
        onPageChange={() => {}}
        onDeleteSaran={() => {}}
      />,
    )

    expect(screen.getByText('2 selected')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^clear$/i }))
    expect(onClearSelection).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: /delete selected/i }))
    expect(onDeleteSelected).toHaveBeenCalledTimes(1)
  })

  it('disables checkboxes, row Delete, Clear, and Delete selected while deletion is pending', () => {
    render(
      <SaranTable
        {...selectionProps}
        saranData={manualSaranPage}
        isLoading={false}
        isDeleting
        selectedIds={new Set([7])}
        onPageChange={() => {}}
        onDeleteSaran={() => {}}
      />,
    )

    for (const checkbox of screen.getAllByRole('checkbox')) {
      expect(checkbox).toBeDisabled()
    }
    expect(
      screen.getAllByRole('button', { name: /^delete saran:/i })[0],
    ).toBeDisabled()
    expect(screen.getByRole('button', { name: /^clear$/i })).toBeDisabled()
    expect(
      screen.getByRole('button', { name: /delete selected/i }),
    ).toBeDisabled()
  })

  it('puts select-all in the leading Manual column and leaves Generated columns unchanged', () => {
    const { unmount } = render(
      <SaranTable
        {...selectionProps}
        saranData={manualSaran}
        isLoading={false}
        isDeleting={false}
        onPageChange={() => {}}
        onDeleteSaran={() => {}}
      />,
    )
    const manualHeaders = screen.getAllByRole('columnheader')
    expect(manualHeaders).toHaveLength(4)
    expect(
      screen.getByRole('checkbox', { name: 'Select all Saran on this page' }),
    ).toBeInTheDocument()
    expect(manualHeaders.slice(1).map((th) => th.textContent)).toEqual([
      'Saran',
      'Created',
      'Actions',
    ])
    unmount()

    render(
      <SaranTable
        {...selectionProps}
        saranData={generatedSaran}
        isLoading={false}
        isDeleting={false}
        onPageChange={() => {}}
        onDeleteSaran={() => {}}
      />,
    )
    expect(
      screen.getAllByRole('columnheader').map((th) => th.textContent),
    ).toEqual(['Saran', 'Masalah', 'Bukti Kutipan', 'Persona', 'Feed'])
  })
})
