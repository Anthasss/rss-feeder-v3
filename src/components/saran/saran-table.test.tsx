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

describe('SaranTable', () => {
  afterEach(() => {
    cleanup()
  })

  it('calls onDeleteSaran with the row when the manual Delete action is clicked', () => {
    const onDeleteSaran = vi.fn()

    render(
      <SaranTable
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
        saranData={manualSaran}
        isLoading={false}
        isDeleting={false}
        onPageChange={() => {}}
      />
    )

    expect(renderWithoutHandler).toBeTypeOf('function')
  })
})
