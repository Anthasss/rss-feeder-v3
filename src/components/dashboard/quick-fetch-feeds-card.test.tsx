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
    latestFetchRun: null,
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

  it('shows status and trigger icons at the top-right of each Feed row with preserved variants', () => {
    const feeds = [
      makeFeed({
        id: 1,
        title: 'Successful Feed',
        latestFetchRun: {
          status: 'success',
          trigger: 'manual',
          errorMessage: null,
        },
      }),
      makeFeed({
        id: 2,
        title: 'Failed Feed',
        url: 'https://failed.example.com/feed.xml',
        isActive: false,
        lastFetchedAt: new Date('2026-03-15T09:00:00.000Z'),
        latestFetchRun: {
          status: 'error',
          trigger: 'cron',
          errorMessage: 'HTTP 503 Service Unavailable',
        },
      }),
    ]

    render(
      <QuickFetchFeedsCard
        feeds={feeds}
        progressByFeedId={{}}
        isBulkFetching={false}
        onFetchFeed={vi.fn()}
        recentFetchRuns={[]}
      />,
    )

    const successRow = screen.getByTestId('dashboard-feed-row-1')
    const timestamp = within(successRow).getByText('2026-03-15 18:30 GMT+8')
    const activeIcon = within(successRow).getByLabelText('Active')
    const successIcon = within(successRow).getByLabelText(
      'Latest Fetch Run succeeded',
    )
    const manualIcon = within(successRow).getByLabelText('Triggered manually')
    expect(activeIcon).toHaveClass('bg-primary')
    expect(successIcon).toHaveClass('bg-primary')
    expect(manualIcon).toHaveClass('border-border')
    expect(
      timestamp.compareDocumentPosition(successIcon) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(
      successIcon.compareDocumentPosition(manualIcon) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()

    const successIconGroup = within(successRow).getByTestId(
      'dashboard-feed-status-icons-1',
    )
    const successActionsColumn = successRow.lastElementChild
    expect(successIconGroup.parentElement).toBe(successActionsColumn)
    expect(successActionsColumn).toHaveClass('sm:flex-col', 'sm:items-end')
    expect(successIconGroup.firstElementChild).toBe(activeIcon)

    const failedRow = screen.getByTestId('dashboard-feed-row-2')
    const disabledIcon = within(failedRow).getByLabelText('Disabled')
    const errorIcon = within(failedRow).getByLabelText('Latest Fetch Run failed')
    const cronIcon = within(failedRow).getByLabelText('Triggered by Cron')
    expect(disabledIcon).toHaveClass('bg-secondary')
    expect(errorIcon).toHaveClass('bg-destructive')
    expect(cronIcon).toHaveClass('border-border')
  })

  it('shows no run status or trigger icons for a Feed with no latest Fetch Run', () => {
    render(
      <QuickFetchFeedsCard
        feeds={[
          makeFeed({
            id: 1,
            title: 'Never Fetched Feed',
            lastFetchedAt: null,
            latestFetchRun: null,
          }),
        ]}
        progressByFeedId={{}}
        isBulkFetching={false}
        onFetchFeed={vi.fn()}
        recentFetchRuns={[]}
      />,
    )

    const row = screen.getByTestId('dashboard-feed-row-1')
    expect(within(row).getByText('Never')).toBeInTheDocument()
    expect(within(row).getByLabelText('Active')).toBeInTheDocument()
    expect(
      within(row).queryByLabelText('Latest Fetch Run succeeded'),
    ).not.toBeInTheDocument()
    expect(
      within(row).queryByLabelText('Latest Fetch Run failed'),
    ).not.toBeInTheDocument()
    expect(
      within(row).queryByLabelText('Triggered manually'),
    ).not.toBeInTheDocument()
    expect(
      within(row).queryByLabelText('Triggered by Cron'),
    ).not.toBeInTheDocument()
  })

  it('shows a failed latest Fetch Run error message beneath the Feed metadata with full text in the title', () => {
    const errorMessage =
      'HTTP 502 Bad Gateway: upstream Feed server returned an invalid response while collecting the Feed, please retry later.'
    const feed = makeFeed({
      id: 2,
      title: 'Failed Feed',
      latestFetchRun: {
        status: 'error',
        trigger: 'cron',
        errorMessage,
      },
    })

    render(
      <QuickFetchFeedsCard
        feeds={[feed]}
        progressByFeedId={{}}
        isBulkFetching={false}
        onFetchFeed={vi.fn()}
        recentFetchRuns={[]}
      />,
    )

    const row = screen.getByTestId('dashboard-feed-row-2')
    const errorBlock = within(row).getByText(errorMessage)
    expect(errorBlock).toHaveAttribute('title', errorMessage)
    expect(errorBlock).toHaveClass(
      'line-clamp-3',
      'border',
      'border-destructive/40',
      'bg-destructive/10',
      'text-destructive',
    )
    const lastFetched = within(row).getByText(/last fetched:/i)
    expect(
      lastFetched.compareDocumentPosition(errorBlock) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('suppresses the persisted error block when live failed progress already shows the error inline', () => {
    const errorMessage = 'HTTP 503 Service Unavailable'
    const feed = makeFeed({
      id: 2,
      title: 'Failed Feed',
      latestFetchRun: {
        status: 'error',
        trigger: 'cron',
        errorMessage,
      },
    })

    render(
      <QuickFetchFeedsCard
        feeds={[feed]}
        progressByFeedId={{
          2: {
            feedId: 2,
            feedTitle: 'Failed Feed',
            status: 'failed',
            addedCount: 0,
            skippedCount: 0,
            errorMessage,
            lastFetchedAt: null,
          },
        }}
        isBulkFetching={false}
        onFetchFeed={vi.fn()}
        recentFetchRuns={[]}
      />,
    )

    const row = screen.getByTestId('dashboard-feed-row-2')
    expect(within(row).queryByTitle(errorMessage)).not.toBeInTheDocument()
    const liveErrors = within(row).getAllByText(new RegExp(errorMessage))
    expect(liveErrors).toHaveLength(1)
    expect(liveErrors[0]).toHaveClass('text-destructive')
  })
})
