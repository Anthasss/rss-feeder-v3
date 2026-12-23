import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type {
  FetchRunHistoryItem,
  ListFetchRunsResult,
} from '@/server/history-core'
import { FetchRunTable } from './fetch-run-table'

function makeFetchRunItem(
  overrides: Partial<FetchRunHistoryItem> = {},
): FetchRunHistoryItem {
  return {
    id: 1,
    feedId: 1,
    feedTitle: 'Example Tech Blog',
    status: 'success',
    trigger: 'manual',
    startedAt: new Date('2026-03-15T10:30:00.000Z'),
    finishedAt: new Date('2026-03-15T10:30:00.245Z'),
    durationMs: 245,
    addedCount: 4,
    skippedCount: 2,
    errorMessage: null,
    ...overrides,
  }
}

function makeHistoryResult(
  items: FetchRunHistoryItem[],
  overrides: Partial<ListFetchRunsResult> = {},
): ListFetchRunsResult {
  return {
    items,
    totalCount: items.length,
    page: 1,
    pageSize: 25,
    totalPages: items.length === 0 ? 0 : 1,
    ...overrides,
  }
}

describe('FetchRunTable', () => {
  afterEach(() => {
    cleanup()
  })

  it('replaces the table with an announced spinner while loading', () => {
    render(
      <FetchRunTable
        history={makeHistoryResult([makeFetchRunItem()])}
        expandedRunIds={new Set()}
        isLoading
        onToggleExpandedRun={vi.fn()}
        onPageChange={vi.fn()}
      />,
    )

    expect(
      screen.getByRole('status', { name: /loading fetch runs/i }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('renders rows, toggles error details, and emits page changes', () => {
    const onToggleExpandedRun = vi.fn()
    const onPageChange = vi.fn()

    const history = makeHistoryResult(
      [
        makeFetchRunItem({
          id: 10,
          feedTitle: 'Example Tech Blog',
          durationMs: 245,
        }),
        makeFetchRunItem({
          id: 11,
          feedTitle: 'Science Daily',
          status: 'error',
          trigger: 'cron',
          durationMs: 8010,
          errorMessage: 'Upstream HTTP 503',
        }),
      ],
      { totalCount: 50, page: 2, pageSize: 25, totalPages: 2 },
    )

    const { rerender } = render(
      <FetchRunTable
        history={history}
        expandedRunIds={new Set()}
        isLoading={false}
        onToggleExpandedRun={onToggleExpandedRun}
        onPageChange={onPageChange}
      />,
    )

    const table = screen.getByRole('table')
    expect(within(table).getByText('245 ms')).toBeInTheDocument()
    expect(within(table).getByText('8.01 s')).toBeInTheDocument()
    expect(screen.queryByText('Upstream HTTP 503')).not.toBeInTheDocument()

    const viewButton = screen.getByRole('button', { name: /view error/i })
    expect(viewButton).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(viewButton)
    expect(onToggleExpandedRun).toHaveBeenCalledWith(11)

    rerender(
      <FetchRunTable
        history={history}
        expandedRunIds={new Set([11])}
        isLoading={false}
        onToggleExpandedRun={onToggleExpandedRun}
        onPageChange={onPageChange}
      />,
    )

    expect(screen.getByText('Upstream HTTP 503')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /hide error/i }),
    ).toHaveAttribute('aria-expanded', 'true')

    const prevButton = screen.getByRole('button', { name: /previous/i })
    const nextButton = screen.getByRole('button', { name: /next/i })
    expect(prevButton).toBeEnabled()
    expect(nextButton).toBeDisabled()

    fireEvent.click(prevButton)
    expect(onPageChange).toHaveBeenCalledWith(1)
  })

  it('renders empty state without pagination when there are no items', () => {
    render(
      <FetchRunTable
        history={makeHistoryResult([])}
        expandedRunIds={new Set()}
        isLoading={false}
        onToggleExpandedRun={vi.fn()}
        onPageChange={vi.fn()}
      />,
    )

    expect(
      screen.getByText('No Fetch Runs found matching the current filters.'),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /previous/i }),
    ).not.toBeInTheDocument()
  })
})
