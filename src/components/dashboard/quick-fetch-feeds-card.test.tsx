import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import type * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { FetchRunHistoryItem } from '@/server/history-core'
import type { DashboardFeedItem } from '@/server/dashboard-core'

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    to,
    children,
    ...props
  }: {
    to: string
    children: React.ReactNode
  } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}))

import { QuickFetchFeedsCard } from './quick-fetch-feeds-card'

function makeFeed(overrides: Partial<DashboardFeedItem> = {}): DashboardFeedItem {
  return {
    id: 1,
    title: 'Example Tech Blog',
    url: 'https://example.com/feed.xml',
    isActive: true,
    lastFetchedAt: new Date('2026-03-15T10:30:00.000Z'),
    ...overrides,
  }
}

function makeFetchRun(
  overrides: Partial<FetchRunHistoryItem> = {},
): FetchRunHistoryItem {
  return {
    id: 100,
    feedId: 1,
    feedTitle: 'Example Tech Blog',
    status: 'success',
    trigger: 'manual',
    startedAt: new Date('2026-03-15T10:30:00.000Z'),
    finishedAt: new Date('2026-03-15T10:30:01.000Z'),
    durationMs: 1000,
    addedCount: 4,
    skippedCount: 2,
    errorMessage: null,
    ...overrides,
  }
}

describe('QuickFetchFeedsCard', () => {
  afterEach(() => {
    cleanup()
  })

  it('summarizes succeeded and failed recent Fetch Runs in the card header', () => {
    const recentFetchRuns = [
      makeFetchRun({ id: 3, status: 'success' }),
      makeFetchRun({ id: 2, status: 'success' }),
      makeFetchRun({ id: 1, status: 'error', errorMessage: 'HTTP 503' }),
    ]

    render(
      <QuickFetchFeedsCard
        feeds={[makeFeed()]}
        progressByFeedId={{}}
        isBulkFetching={false}
        onFetchFeed={vi.fn()}
        recentFetchRuns={recentFetchRuns}
      />,
    )

    const card = screen.getByLabelText(/quick-fetch feeds/i)
    expect(within(card).getByText(/2 succeeded/i)).toBeInTheDocument()
    expect(within(card).getByText(/1 failed/i)).toBeInTheDocument()
  })

  it('shows a no-runs message instead of a zero succeeded/failed summary', () => {
    render(
      <QuickFetchFeedsCard
        feeds={[makeFeed()]}
        progressByFeedId={{}}
        isBulkFetching={false}
        onFetchFeed={vi.fn()}
        recentFetchRuns={[]}
      />,
    )

    const card = screen.getByLabelText(/quick-fetch feeds/i)
    expect(within(card).getByText(/no recent fetch runs/i)).toBeInTheDocument()
    expect(within(card).queryByText(/0 succeeded/i)).not.toBeInTheDocument()
    expect(within(card).queryByText(/0 failed/i)).not.toBeInTheDocument()
  })

  it('keeps the Feed rows and Manage Feeds link', () => {
    render(
      <QuickFetchFeedsCard
        feeds={[makeFeed()]}
        progressByFeedId={{}}
        isBulkFetching={false}
        onFetchFeed={vi.fn()}
        recentFetchRuns={[]}
      />,
    )

    expect(screen.getByTestId('dashboard-feed-row-1')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /manage feeds/i }),
    ).toHaveAttribute('href', '/feeds')
  })
})
