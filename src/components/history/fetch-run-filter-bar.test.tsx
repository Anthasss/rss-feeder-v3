import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_FETCH_RUN_FILTERS,
  FetchRunFilterBar,
} from './fetch-run-filter-bar'

// Radix Tooltip's arrow measures itself with ResizeObserver, which jsdom lacks.
if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}

describe('FetchRunFilterBar', () => {
  afterEach(() => {
    cleanup()
  })

  it('submits search query, updates filters, and shows Clear filters only when active', async () => {
    const onSearchInputChange = vi.fn()
    const onSearchSubmit = vi.fn((e: React.FormEvent<HTMLFormElement>) =>
      e.preventDefault(),
    )
    const onFilterChange = vi.fn()
    const onClearFilters = vi.fn()

    const { rerender } = render(
      <FetchRunFilterBar
        totalCount={12}
        searchInput="503"
        filters={DEFAULT_FETCH_RUN_FILTERS}
        feeds={[{ id: 2, title: 'Science Daily' }]}
        isLoading={false}
        hasActiveFilters={false}
        onSearchInputChange={onSearchInputChange}
        onSearchSubmit={onSearchSubmit}
        onFilterChange={onFilterChange}
        onClearFilters={onClearFilters}
      />,
    )

    expect(
      screen.queryByRole('button', { name: /clear filters/i }),
    ).not.toBeInTheDocument()

    expect(screen.getByLabelText('12 Fetch Runs recorded')).toHaveTextContent(
      '12',
    )

    fireEvent.focus(screen.getByLabelText('12 Fetch Runs recorded'))
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      '12 Fetch Runs recorded',
    )

    fireEvent.change(screen.getByLabelText(/search fetch runs/i), {
      target: { value: 'timeout' },
    })
    expect(onSearchInputChange).toHaveBeenCalledWith('timeout')

    fireEvent.click(screen.getByRole('button', { name: /^search$/i }))
    expect(onSearchSubmit).toHaveBeenCalledTimes(1)

    fireEvent.change(screen.getByLabelText(/^feed$/i), {
      target: { value: '2' },
    })
    expect(onFilterChange).toHaveBeenCalledWith('feedId', '2')

    fireEvent.change(screen.getByLabelText(/^status$/i), {
      target: { value: 'error' },
    })
    expect(onFilterChange).toHaveBeenCalledWith('status', 'error')

    fireEvent.change(screen.getByLabelText(/^from$/i), {
      target: { value: '2026-03-10' },
    })
    expect(onFilterChange).toHaveBeenCalledWith('from', '2026-03-10')

    fireEvent.change(screen.getByLabelText(/^to$/i), {
      target: { value: '2026-03-15' },
    })
    expect(onFilterChange).toHaveBeenCalledWith('to', '2026-03-15')

    rerender(
      <FetchRunFilterBar
        totalCount={12}
        searchInput=""
        filters={{ ...DEFAULT_FETCH_RUN_FILTERS, status: 'error' }}
        feeds={[{ id: 2, title: 'Science Daily' }]}
        isLoading={false}
        hasActiveFilters={true}
        onSearchInputChange={onSearchInputChange}
        onSearchSubmit={onSearchSubmit}
        onFilterChange={onFilterChange}
        onClearFilters={onClearFilters}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /clear filters/i }))
    expect(onClearFilters).toHaveBeenCalledTimes(1)
  })
})
