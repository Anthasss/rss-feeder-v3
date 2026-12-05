import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PaginationFooter } from './pagination-footer'

afterEach(() => {
  cleanup()
})

describe('PaginationFooter', () => {
  it('renders nothing when totalPages is 0', () => {
    const { container } = render(
      <PaginationFooter
        page={1}
        pageSize={25}
        totalCount={0}
        totalPages={0}
        isLoading={false}
        onPageChange={vi.fn()}
      />,
    )

    expect(container.firstChild).toBeNull()
  })

  it('computes rangeStart and rangeEnd and disables Previous on page 1', () => {
    const onPageChange = vi.fn()
    render(
      <PaginationFooter
        page={1}
        pageSize={25}
        totalCount={30}
        totalPages={2}
        isLoading={false}
        onPageChange={onPageChange}
      />,
    )

    expect(
      screen.getByText('Showing 1–25 of 30 · Page 1 of 2'),
    ).toBeInTheDocument()
    const prev = screen.getByRole('button', { name: /previous/i })
    const next = screen.getByRole('button', { name: /next/i })
    expect(prev).toBeDisabled()
    expect(next).toBeEnabled()

    fireEvent.click(next)
    expect(onPageChange).toHaveBeenCalledWith(2)
  })

  it('clamps rangeEnd to totalCount on the last page and disables Next', () => {
    const onPageChange = vi.fn()
    render(
      <PaginationFooter
        page={2}
        pageSize={25}
        totalCount={30}
        totalPages={2}
        isLoading={false}
        onPageChange={onPageChange}
      />,
    )

    expect(
      screen.getByText('Showing 26–30 of 30 · Page 2 of 2'),
    ).toBeInTheDocument()
    const prev = screen.getByRole('button', { name: /previous/i })
    const next = screen.getByRole('button', { name: /next/i })
    expect(prev).toBeEnabled()
    expect(next).toBeDisabled()

    fireEvent.click(prev)
    expect(onPageChange).toHaveBeenCalledWith(1)
  })

  it('disables both buttons while loading', () => {
    render(
      <PaginationFooter
        page={2}
        pageSize={25}
        totalCount={75}
        totalPages={3}
        isLoading={true}
        onPageChange={vi.fn()}
      />,
    )

    expect(screen.getByRole('button', { name: /previous/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /next/i })).toBeDisabled()
  })
})
