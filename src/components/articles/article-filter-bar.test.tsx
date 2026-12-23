import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ArticleFilterBar } from './article-filter-bar'
import { DEFAULT_FILTERS } from './article-helpers'

describe('ArticleFilterBar', () => {
  afterEach(() => {
    cleanup()
  })

  it('submits search query and clears all filters when Clear filters is clicked', () => {
    const onFiltersChange = vi.fn()
    render(
      <ArticleFilterBar
        totalCount={14}
        filters={DEFAULT_FILTERS}
        feeds={[{ id: 1, title: 'Tech Blog' }]}
        isLoading={false}
        onFiltersChange={onFiltersChange}
      />,
    )

    expect(
      screen.queryByRole('button', { name: /clear filters/i }),
    ).not.toBeInTheDocument()

    const searchInput = screen.getByLabelText(/search articles/i)
    fireEvent.change(searchInput, { target: { value: '  postgres  ' } })
    fireEvent.submit(searchInput.closest('form')!)

    expect(onFiltersChange).toHaveBeenCalledWith({
      ...DEFAULT_FILTERS,
      query: '  postgres  ',
    })

    const clearButton = screen.getByRole('button', { name: /clear filters/i })
    fireEvent.click(clearButton)

    expect(onFiltersChange).toHaveBeenLastCalledWith(DEFAULT_FILTERS)
    expect((searchInput as HTMLInputElement).value).toBe('')
  })

  it('notifies parent when feed, saran status, dates, or sort options change', () => {
    const onFiltersChange = vi.fn()
    render(
      <ArticleFilterBar
        totalCount={14}
        filters={DEFAULT_FILTERS}
        feeds={[{ id: 2, title: 'Systems Weekly' }]}
        isLoading={false}
        onFiltersChange={onFiltersChange}
      />,
    )

    fireEvent.change(screen.getByLabelText('Feed'), { target: { value: '2' } })
    expect(onFiltersChange).toHaveBeenLastCalledWith({
      ...DEFAULT_FILTERS,
      feedId: '2',
    })

    fireEvent.change(screen.getByLabelText('Saran Status'), {
      target: { value: 'completed' },
    })
    expect(onFiltersChange).toHaveBeenLastCalledWith({
      ...DEFAULT_FILTERS,
      saranStatus: 'completed',
    })

    fireEvent.change(screen.getByLabelText('From Date'), {
      target: { value: '2026-03-01' },
    })
    expect(onFiltersChange).toHaveBeenLastCalledWith({
      ...DEFAULT_FILTERS,
      from: '2026-03-01',
    })

    fireEvent.change(screen.getByLabelText('To Date'), {
      target: { value: '2026-03-15' },
    })
    expect(onFiltersChange).toHaveBeenLastCalledWith({
      ...DEFAULT_FILTERS,
      to: '2026-03-15',
    })
  })
})
