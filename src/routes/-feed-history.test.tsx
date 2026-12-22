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
import type { Feed } from '@/db/schema'
import type {
  FetchRunHistoryItem,
  ListFetchRunsResult,
} from '@/server/history-core'

const mockListFetchRunsFn = vi.fn()
const mockListFeedsFn = vi.fn()

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (opts: Record<string, unknown>) => opts,
}))

vi.mock('@/server/history', () => ({
  listFetchRunsFn: (opts?: { data?: unknown }) =>
    mockListFetchRunsFn(opts?.data),
}))

vi.mock('@/server/feeds', () => ({
  listFeedsFn: () => mockListFeedsFn(),
}))

import { FeedHistoryPage } from './feed-history'

function makeFeed(overrides: Partial<Feed> = {}): Feed {
  const now = new Date('2026-03-01T00:00:00.000Z')
  return {
    id: 1,
    url: 'https://example.com/feed.xml',
    title: 'Example Tech Blog',
    description: null,
    siteUrl: 'https://example.com',
    isActive: true,
    lastFetchedAt: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  }
}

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

describe('FeedHistoryPage', () => {
  beforeEach(() => {
    mockListFetchRunsFn.mockReset()
    mockListFeedsFn.mockReset()
  })

  afterEach(() => {
    cleanup()
  })

  it('displays Fetch Runs in a straight-edged table with Feed, status badge, trigger badge, timestamp, duration, and added/skipped counts', () => {
    const feeds = [
      makeFeed({ id: 1, title: 'Example Tech Blog' }),
      makeFeed({ id: 2, title: 'Science Daily' }),
    ]
    const initialHistory = makeHistoryResult([
      makeFetchRunItem({
        id: 10,
        feedId: 1,
        feedTitle: 'Example Tech Blog',
        status: 'success',
        trigger: 'manual',
        startedAt: new Date('2026-03-15T10:30:00.000Z'),
        durationMs: 245,
        addedCount: 4,
        skippedCount: 2,
        errorMessage: null,
      }),
      makeFetchRunItem({
        id: 11,
        feedId: 2,
        feedTitle: 'Science Daily',
        status: 'error',
        trigger: 'cron',
        startedAt: new Date('2026-03-14T00:00:12.000Z'),
        durationMs: 8010,
        addedCount: 0,
        skippedCount: 0,
        errorMessage: 'Upstream HTTP 503 Service Unavailable',
      }),
    ])

    render(<FeedHistoryPage initialHistory={initialHistory} feeds={feeds} />)

    const table = screen.getByRole('table')
    expect(table).toBeInTheDocument()

    const rows = within(table).getAllByRole('row')
    // 1 header row + 2 data rows
    expect(rows).toHaveLength(3)

    const firstRow = within(rows[1])
    expect(firstRow.getByText('Example Tech Blog')).toBeInTheDocument()
    expect(firstRow.getByText('success')).toBeInTheDocument()
    expect(firstRow.getByText('manual')).toBeInTheDocument()
    expect(firstRow.getByText(/2026-03-15 18:30 GMT\+8/)).toBeInTheDocument()
    expect(firstRow.getByText('245 ms')).toBeInTheDocument()
    expect(firstRow.getByText('4')).toBeInTheDocument()
    expect(firstRow.getByText('2')).toBeInTheDocument()

    const secondRow = within(rows[2])
    expect(secondRow.getByText('Science Daily')).toBeInTheDocument()
    expect(secondRow.getByText('error')).toBeInTheDocument()
    expect(secondRow.getByText('cron')).toBeInTheDocument()
    expect(secondRow.getByText(/2026-03-14 08:00 GMT\+8/)).toBeInTheDocument()
    expect(secondRow.getByText('8.01 s')).toBeInTheDocument()
  })

  it('displays an empty state when no Fetch Runs match', () => {
    render(
      <FeedHistoryPage
        initialHistory={makeHistoryResult([])}
        feeds={[makeFeed({ id: 1, title: 'Example Tech Blog' })]}
      />,
    )

    expect(screen.getByText(/no fetch runs found/i)).toBeInTheDocument()
  })

  it('filters Fetch Runs by Feed, status, and date range', async () => {
    const feeds = [
      makeFeed({ id: 1, title: 'Example Tech Blog' }),
      makeFeed({ id: 2, title: 'Science Daily' }),
    ]
    const initialHistory = makeHistoryResult([
      makeFetchRunItem({
        id: 10,
        feedId: 1,
        feedTitle: 'Example Tech Blog',
        status: 'success',
      }),
    ])
    const filteredByFeed = makeHistoryResult([
      makeFetchRunItem({
        id: 11,
        feedId: 2,
        feedTitle: 'Science Daily',
        status: 'error',
        errorMessage: 'Timeout',
      }),
    ])
    const filteredByDate = makeHistoryResult([
      makeFetchRunItem({
        id: 12,
        feedId: 2,
        feedTitle: 'Science Daily',
        status: 'error',
        startedAt: new Date('2026-03-12T08:00:00.000Z'),
        errorMessage: 'HTTP 500',
      }),
    ])

    mockListFetchRunsFn
      .mockResolvedValueOnce(filteredByFeed)
      .mockResolvedValueOnce(filteredByFeed)
      .mockResolvedValueOnce(filteredByDate)
      .mockResolvedValueOnce(filteredByDate)

    render(<FeedHistoryPage initialHistory={initialHistory} feeds={feeds} />)

    fireEvent.change(screen.getByLabelText(/^feed$/i), {
      target: { value: '2' },
    })

    await waitFor(() => {
      expect(mockListFetchRunsFn).toHaveBeenCalledWith({
        feedId: 2,
        status: undefined,
        from: undefined,
        to: undefined,
        page: 1,
      })
    })
    expect(
      within(screen.getByRole('table')).getByText('Science Daily'),
    ).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/^status$/i), {
      target: { value: 'error' },
    })

    await waitFor(() => {
      expect(mockListFetchRunsFn).toHaveBeenCalledWith({
        feedId: 2,
        status: 'error',
        from: undefined,
        to: undefined,
        page: 1,
      })
    })

    fireEvent.change(screen.getByLabelText(/^from$/i), {
      target: { value: '2026-03-10' },
    })

    await waitFor(() => {
      expect(mockListFetchRunsFn).toHaveBeenCalledWith({
        feedId: 2,
        status: 'error',
        from: '2026-03-10',
        to: undefined,
        page: 1,
      })
    })

    fireEvent.change(screen.getByLabelText(/^to$/i), {
      target: { value: '2026-03-15' },
    })

    await waitFor(() => {
      expect(mockListFetchRunsFn).toHaveBeenCalledWith({
        feedId: 2,
        status: 'error',
        from: '2026-03-10',
        to: '2026-03-15',
        page: 1,
      })
    })
  })

  it('expands and collapses full errorMessage details for failed Fetch Runs', () => {
    const fullError =
      'Upstream HTTP 503 Service Unavailable — timeout after 8000ms'
    const initialHistory = makeHistoryResult([
      makeFetchRunItem({
        id: 21,
        feedTitle: 'Healthy Feed',
        status: 'success',
        errorMessage: null,
      }),
      makeFetchRunItem({
        id: 22,
        feedTitle: 'Broken Feed',
        status: 'error',
        errorMessage: fullError,
      }),
    ])

    render(<FeedHistoryPage initialHistory={initialHistory} feeds={[]} />)

    expect(screen.queryByText(fullError)).not.toBeInTheDocument()

    const viewButtons = screen.getAllByRole('button', { name: /view error/i })
    expect(viewButtons).toHaveLength(1)
    expect(viewButtons[0]).toHaveAttribute('aria-expanded', 'false')

    fireEvent.click(viewButtons[0])

    expect(screen.getByText(fullError)).toBeInTheDocument()
    const hideButton = screen.getByRole('button', { name: /hide error/i })
    expect(hideButton).toHaveAttribute('aria-expanded', 'true')

    fireEvent.click(hideButton)

    expect(screen.queryByText(fullError)).not.toBeInTheDocument()
  })

  it('paginates 25-item pages while preserving active filters', async () => {
    const page1Filtered = makeHistoryResult(
      [makeFetchRunItem({ id: 30, feedTitle: 'Page 1 Run', status: 'error' })],
      { totalCount: 52, page: 1, pageSize: 25, totalPages: 3 },
    )
    const page2Filtered = makeHistoryResult(
      [makeFetchRunItem({ id: 31, feedTitle: 'Page 2 Run', status: 'error' })],
      { totalCount: 52, page: 2, pageSize: 25, totalPages: 3 },
    )

    mockListFetchRunsFn
      .mockResolvedValueOnce(page1Filtered)
      .mockResolvedValueOnce(page2Filtered)
      .mockResolvedValueOnce(page1Filtered)

    const initialHistory = makeHistoryResult(
      [makeFetchRunItem({ id: 1, feedTitle: 'Initial Run' })],
      { totalCount: 60, page: 1, pageSize: 25, totalPages: 3 },
    )

    render(<FeedHistoryPage initialHistory={initialHistory} feeds={[]} />)

    fireEvent.change(screen.getByLabelText(/^status$/i), {
      target: { value: 'error' },
    })

    await waitFor(() => {
      expect(screen.getByText('Page 1 Run')).toBeInTheDocument()
    })

    const prevButton = screen.getByRole('button', { name: /previous/i })
    const nextButton = screen.getByRole('button', { name: /next/i })
    expect(prevButton).toBeDisabled()
    expect(nextButton).toBeEnabled()
    expect(screen.getByText(/page 1 of 3/i)).toBeInTheDocument()

    fireEvent.click(nextButton)

    await waitFor(() => {
      expect(mockListFetchRunsFn).toHaveBeenCalledWith({
        feedId: undefined,
        status: 'error',
        from: undefined,
        to: undefined,
        page: 2,
      })
    })
    expect(screen.getByText('Page 2 Run')).toBeInTheDocument()
    expect(screen.getByText(/page 2 of 3/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /previous/i })).toBeEnabled()

    fireEvent.click(screen.getByRole('button', { name: /previous/i }))

    await waitFor(() => {
      expect(mockListFetchRunsFn).toHaveBeenCalledWith({
        feedId: undefined,
        status: 'error',
        from: undefined,
        to: undefined,
        page: 1,
      })
    })
  })

  it('shows Clear filters inline when filters are active and resets on click without a standalone filter card', async () => {
    const initialHistory = makeHistoryResult([
      makeFetchRunItem({ id: 1, feedTitle: 'Initial Run', status: 'success' }),
    ])
    const filteredHistory = makeHistoryResult([
      makeFetchRunItem({ id: 2, feedTitle: 'Errored Run', status: 'error' }),
    ])
    mockListFetchRunsFn
      .mockResolvedValueOnce(filteredHistory)
      .mockResolvedValueOnce(initialHistory)

    render(<FeedHistoryPage initialHistory={initialHistory} feeds={[makeFeed()]} />)

    expect(screen.queryByText(/filter fetch runs/i)).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /clear filters/i }),
    ).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/^status$/i), {
      target: { value: 'error' },
    })

    const clearButton = await screen.findByRole('button', {
      name: /clear filters/i,
    })
    expect(clearButton).toBeInTheDocument()

    fireEvent.click(clearButton)

    await waitFor(() => {
      expect(mockListFetchRunsFn).toHaveBeenLastCalledWith({
        query: undefined,
        feedId: undefined,
        status: undefined,
        from: undefined,
        to: undefined,
        page: 1,
      })
    })
    expect(
      screen.queryByRole('button', { name: /clear filters/i }),
    ).not.toBeInTheDocument()
  })

  it('searches Fetch Runs by keyword and clears search on Clear filters', async () => {
    const initialHistory = makeHistoryResult([
      makeFetchRunItem({ id: 1, feedTitle: 'Initial Run', status: 'success' }),
    ])
    const searchedHistory = makeHistoryResult([
      makeFetchRunItem({
        id: 2,
        feedTitle: 'Broken Feed',
        status: 'error',
        errorMessage: 'HTTP 503 timeout',
      }),
    ])
    mockListFetchRunsFn
      .mockResolvedValueOnce(searchedHistory)
      .mockResolvedValueOnce(initialHistory)

    render(<FeedHistoryPage initialHistory={initialHistory} feeds={[makeFeed()]} />)

    const searchBox = screen.getByLabelText(/search fetch runs/i)
    fireEvent.change(searchBox, { target: { value: '503' } })
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }))

    await waitFor(() => {
      expect(mockListFetchRunsFn).toHaveBeenCalledWith({
        query: '503',
        feedId: undefined,
        status: undefined,
        from: undefined,
        to: undefined,
        page: 1,
      })
    })
    expect(await screen.findByText('Broken Feed')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /clear filters/i }))

    await waitFor(() => {
      expect(mockListFetchRunsFn).toHaveBeenLastCalledWith({
        query: undefined,
        feedId: undefined,
        status: undefined,
        from: undefined,
        to: undefined,
        page: 1,
      })
    })
    expect((searchBox as HTMLInputElement).value).toBe('')
  })
})
