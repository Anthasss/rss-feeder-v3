import '@testing-library/jest-dom/vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import type * as React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CollectFeedResult } from '@/server/collect-core'
import type { DashboardData } from '@/server/dashboard-core'

const mockGetDashboardDataFn = vi.fn()
const mockCollectFeedFn = vi.fn()
const mockShowErrorToast = vi.fn()

vi.mock('@/components/error-toast', () => ({
  showErrorToast: (message: string, options?: unknown) =>
    mockShowErrorToast(message, options),
}))

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (opts: Record<string, unknown>) => opts,
  Link: ({
    to,
    search,
    children,
    ...props
  }: {
    to: string
    search?: Record<string, unknown>
    children: React.ReactNode
  } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a
      href={
        search
          ? `${to}?${new URLSearchParams(
              Object.entries(search).map(([key, value]) => [
                key,
                String(value),
              ]),
            ).toString()}`
          : to
      }
      {...props}
    >
      {children}
    </a>
  ),
}))

vi.mock('@/server/dashboard', () => ({
  getDashboardDataFn: () => mockGetDashboardDataFn(),
}))

vi.mock('@/server/collect', () => ({
  collectFeedFn: (args: unknown) => mockCollectFeedFn(args),
}))

import { DashboardPage } from './index'

function makeDashboardData(
  overrides: Partial<DashboardData> = {},
): DashboardData {
  return {
    metrics: {
      feeds: {
        total: 3,
        active: 2,
        disabled: 1,
      },
      articles: {
        total: 128,
        byStatus: {
          pending: 40,
          completed: 70,
          no_problem: 15,
          error: 3,
        },
      },
      saran: {
        generated: 200,
        manual: 45,
      },
    },
    feeds: [
      {
        id: 1,
        title: 'Example Tech Blog',
        url: 'https://example.com/feed.xml',
        isActive: true,
        lastFetchedAt: new Date('2026-03-15T10:30:00.000Z'),
        latestFetchRun: {
          status: 'success',
          trigger: 'manual',
          errorMessage: null,
        },
      },
      {
        id: 2,
        title: 'Release Notes',
        url: 'https://releases.example.org/atom.xml',
        isActive: true,
        lastFetchedAt: null,
        latestFetchRun: null,
      },
      {
        id: 3,
        title: 'Paused Feed',
        url: 'https://paused.example.net/rss.xml',
        isActive: false,
        lastFetchedAt: new Date('2026-03-15T00:00:00.000Z'),
        latestFetchRun: {
          status: 'error',
          trigger: 'cron',
          errorMessage: 'HTTP 502 Bad Gateway',
        },
      },
    ],
    recentFetchRuns: [
      {
        id: 50,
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
      },
      {
        id: 49,
        feedId: 3,
        feedTitle: 'Paused Feed',
        status: 'error',
        trigger: 'cron',
        startedAt: new Date('2026-03-15T00:00:00.000Z'),
        finishedAt: new Date('2026-03-15T00:00:02.000Z'),
        durationMs: 2000,
        addedCount: 0,
        skippedCount: 0,
        errorMessage: 'HTTP 502 Bad Gateway',
      },
    ],
    lastUsedNotebooks: {
      topic: null,
      similarity: null,
    },
    ...overrides,
  }
}

function makeCollectResult(
  overrides: Partial<CollectFeedResult> = {},
): CollectFeedResult {
  const feedId = overrides.feedId ?? 1
  const status = overrides.status ?? 'success'
  const addedCount = overrides.addedCount ?? 0
  const skippedCount = overrides.skippedCount ?? 0
  const errorMessage = overrides.errorMessage ?? null
  const lastFetchedAt =
    overrides.lastFetchedAt === undefined
      ? new Date('2026-03-15T11:00:00.000Z')
      : overrides.lastFetchedAt

  return {
    feedId,
    status,
    trigger: 'manual',
    fetchRun: {
      id: 50,
      feedId,
      status,
      trigger: 'manual',
      startedAt: new Date('2026-03-15T11:00:00.000Z'),
      finishedAt: new Date('2026-03-15T11:00:01.000Z'),
      durationMs: 1000,
      addedCount,
      skippedCount,
      errorMessage,
    },
    addedCount,
    skippedCount,
    errorMessage,
    lastFetchedAt,
    ...overrides,
  }
}

describe('DashboardPage', () => {
  beforeEach(() => {
    mockGetDashboardDataFn.mockReset()
    mockCollectFeedFn.mockReset()
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('renders Feed counts (active vs disabled), total Article count, and recent Fetch Runs summary', () => {
    const data = makeDashboardData()

    render(<DashboardPage initialData={data} />)

    const feedsCard = screen.getByTestId('metric-card-feeds')
    expect(within(feedsCard).getByText('3')).toBeInTheDocument()
    expect(within(feedsCard).getByText(/2 active/i)).toBeInTheDocument()
    expect(within(feedsCard).getByText(/1 disabled/i)).toBeInTheDocument()

    const articlesCard = screen.getByTestId('metric-card-articles')
    expect(within(articlesCard).getByText('128')).toBeInTheDocument()

    const generatedCard = screen.getByTestId('metric-card-generated-saran')
    expect(within(generatedCard).getByText('200')).toBeInTheDocument()
    expect(within(generatedCard).getByText(/40 pending/i)).toBeInTheDocument()
    expect(within(generatedCard).getByText(/70 completed/i)).toBeInTheDocument()
    expect(
      within(generatedCard).getByText(/15 no_problem/i),
    ).toBeInTheDocument()
    expect(within(generatedCard).getByText(/3 error/i)).toBeInTheDocument()

    const manualCard = screen.getByTestId('metric-card-manual-saran')
    expect(within(manualCard).getByText('45')).toBeInTheDocument()
    expect(
      within(manualCard).getByText('Added via kotak saran app'),
    ).toBeInTheDocument()

    const quickFetchSection = screen.getByLabelText(/quick-fetch feeds/i)
    expect(
      within(quickFetchSection).getByText(/1 succeeded/i),
    ).toBeInTheDocument()
    expect(within(quickFetchSection).getByText(/1 failed/i)).toBeInTheDocument()

    expect(
      screen.queryByLabelText(/recent fetch runs/i),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: /view feed history/i }),
    ).not.toBeInTheDocument()
  })

  it('shows each Feed latest Fetch Run icons in its Quick-Fetch row and removes the Recent Fetch Runs card', () => {
    render(<DashboardPage initialData={makeDashboardData()} />)

    const quickFetchSection = screen.getByLabelText(/quick-fetch feeds/i)
    const feed1Row = within(quickFetchSection).getByTestId(
      'dashboard-feed-row-1',
    )
    expect(within(feed1Row).getByText(/last fetched:/i)).toBeInTheDocument()
    expect(within(feed1Row).getByLabelText('Active')).toHaveClass('bg-primary')
    expect(
      within(feed1Row).getByLabelText('Latest Fetch Run succeeded'),
    ).toHaveClass('bg-primary')
    expect(
      within(feed1Row).getByLabelText('Triggered manually'),
    ).toHaveClass('border-border')

    const feed2Row = within(quickFetchSection).getByTestId(
      'dashboard-feed-row-2',
    )
    expect(within(feed2Row).getByText('Never')).toBeInTheDocument()
    expect(within(feed2Row).getByLabelText('Active')).toBeInTheDocument()
    expect(
      within(feed2Row).queryByLabelText('Latest Fetch Run succeeded'),
    ).not.toBeInTheDocument()
    expect(
      within(feed2Row).queryByLabelText('Latest Fetch Run failed'),
    ).not.toBeInTheDocument()
    expect(
      within(feed2Row).queryByLabelText('Triggered manually'),
    ).not.toBeInTheDocument()
    expect(
      within(feed2Row).queryByLabelText('Triggered by Cron'),
    ).not.toBeInTheDocument()

    const feed3Row = within(quickFetchSection).getByTestId(
      'dashboard-feed-row-3',
    )
    expect(within(feed3Row).getByLabelText('Disabled')).toHaveClass(
      'bg-secondary',
    )
    expect(
      within(feed3Row).getByLabelText('Latest Fetch Run failed'),
    ).toHaveClass('bg-destructive')
    expect(within(feed3Row).getByLabelText('Triggered by Cron')).toHaveClass(
      'border-border',
    )

    expect(
      screen.queryByLabelText(/recent fetch runs/i),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: /view feed history/i }),
    ).not.toBeInTheDocument()
  })

  it('shows a failed latest Fetch Run error message below the Feed metadata with full text in the title', () => {
    const errorMessage =
      'HTTP 502 Bad Gateway: upstream Feed server returned an invalid response while collecting the Feed, please retry later.'
    const baseData = makeDashboardData()
    const data = makeDashboardData({
      feeds: baseData.feeds.map((feed) =>
        feed.id === 3
          ? {
              ...feed,
              latestFetchRun: {
                status: 'error' as const,
                trigger: 'cron' as const,
                errorMessage,
              },
            }
          : feed,
      ),
    })

    render(<DashboardPage initialData={data} />)

    const feed3Row = screen.getByTestId('dashboard-feed-row-3')
    const errorBlock = within(feed3Row).getByText(errorMessage)
    expect(errorBlock).toHaveAttribute('title', errorMessage)
    expect(errorBlock).toHaveClass(
      'line-clamp-3',
      'border',
      'border-destructive/40',
      'bg-destructive/10',
      'text-destructive',
    )
    expect(
      within(feed3Row).getByLabelText('Latest Fetch Run failed'),
    ).toBeInTheDocument()
  })

  it('suppresses the persisted error block while live failed progress shows the error inline', async () => {
    const errorMessage = 'HTTP 503 Service Unavailable'
    const baseData = makeDashboardData()
    const failedFeeds = baseData.feeds.map((feed) =>
      feed.id === 1
        ? {
            ...feed,
            latestFetchRun: {
              status: 'error' as const,
              trigger: 'manual' as const,
              errorMessage,
            },
          }
        : feed,
    )
    const failedData = makeDashboardData({ feeds: failedFeeds })
    mockCollectFeedFn.mockResolvedValue(
      makeCollectResult({
        feedId: 1,
        status: 'error',
        errorMessage,
      }),
    )
    mockGetDashboardDataFn.mockResolvedValue(failedData)

    render(<DashboardPage initialData={failedData} />)

    const row = screen.getByTestId('dashboard-feed-row-1')
    expect(within(row).getByTitle(errorMessage)).toBeInTheDocument()

    fireEvent.click(within(row).getByRole('button', { name: /fetch now/i }))

    await waitFor(() => {
      expect(mockGetDashboardDataFn).toHaveBeenCalledTimes(1)
      expect(
        within(row).getAllByText(new RegExp(errorMessage)),
      ).toHaveLength(1)
    })
    expect(within(row).queryByTitle(errorMessage)).not.toBeInTheDocument()
    expect(within(row).getByText(new RegExp(errorMessage))).toHaveClass(
      'text-destructive',
    )
  })

  it('updates a Feed latest Fetch Run icons after a quick-fetch refresh', async () => {
    const baseData = makeDashboardData()
    const initialData = makeDashboardData({
      feeds: baseData.feeds.map((feed) =>
        feed.id === 1
          ? {
              ...feed,
              latestFetchRun: {
                status: 'error',
                trigger: 'cron',
                errorMessage: 'HTTP 503 Service Unavailable',
              },
            }
          : feed,
      ),
    })
    const refreshedData = makeDashboardData()

    mockCollectFeedFn.mockResolvedValue(
      makeCollectResult({
        feedId: 1,
        addedCount: 2,
        skippedCount: 1,
      }),
    )
    mockGetDashboardDataFn.mockResolvedValue(refreshedData)

    render(<DashboardPage initialData={initialData} />)

    const row = screen.getByTestId('dashboard-feed-row-1')
    expect(
      within(row).getByLabelText('Latest Fetch Run failed'),
    ).toBeInTheDocument()
    expect(within(row).getByLabelText('Triggered by Cron')).toBeInTheDocument()

    fireEvent.click(within(row).getByRole('button', { name: /fetch now/i }))

    await waitFor(() => {
      expect(
        within(row).getByLabelText('Latest Fetch Run succeeded'),
      ).toBeInTheDocument()
    })
    expect(
      within(row).getByLabelText('Triggered manually'),
    ).toBeInTheDocument()
    expect(
      within(row).queryByLabelText('Latest Fetch Run failed'),
    ).not.toBeInTheDocument()
    expect(
      within(row).queryByLabelText('Triggered by Cron'),
    ).not.toBeInTheDocument()
  })

  it('renders empty states and disables Fetch All Active Feeds when there are no active Feeds', () => {
    const emptyData = makeDashboardData({
      metrics: {
        feeds: { total: 0, active: 0, disabled: 0 },
        articles: {
          total: 0,
          byStatus: { pending: 0, completed: 0, no_problem: 0, error: 0 },
        },
        saran: { generated: 0, manual: 0 },
      },
      feeds: [],
      recentFetchRuns: [],
    })

    render(<DashboardPage initialData={emptyData} />)

    expect(
      screen.getByRole('button', { name: /fetch all active feeds/i }),
    ).toBeDisabled()
    expect(screen.getByText(/no feeds configured yet/i)).toBeInTheDocument()
    expect(
      screen.queryByText(/no fetch runs recorded yet/i),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByLabelText(/recent fetch runs/i),
    ).not.toBeInTheDocument()
    expect(
      within(screen.getByLabelText(/quick-fetch feeds/i)).getByText(
        /no recent fetch runs/i,
      ),
    ).toBeInTheDocument()
  })

  it('fans out Fetch All Active Feeds with live progress and refreshes metrics and Feed icons on completion', async () => {
    const initialData = makeDashboardData({
      feeds: makeDashboardData().feeds.map((feed) => {
        if (feed.id === 1) {
          return {
            ...feed,
            latestFetchRun: {
              status: 'error' as const,
              trigger: 'cron' as const,
              errorMessage: 'HTTP 503 Service Unavailable',
            },
          }
        }
        return feed
      }),
    })
    const refreshedData = makeDashboardData({
      metrics: {
        feeds: { total: 3, active: 2, disabled: 1 },
        articles: {
          total: 135,
          byStatus: { pending: 47, completed: 70, no_problem: 15, error: 3 },
        },
        saran: { generated: 200, manual: 45 },
      },
      feeds: makeDashboardData().feeds.map((feed) =>
        feed.id === 1 || feed.id === 2
          ? {
              ...feed,
              latestFetchRun: {
                status: 'success' as const,
                trigger: 'manual' as const,
                errorMessage: null,
              },
            }
          : feed,
      ),
      recentFetchRuns: [
        {
          id: 51,
          feedId: 2,
          feedTitle: 'Release Notes',
          status: 'success',
          trigger: 'manual',
          startedAt: new Date('2026-03-15T11:00:00.000Z'),
          finishedAt: new Date('2026-03-15T11:00:01.000Z'),
          durationMs: 900,
          addedCount: 7,
          skippedCount: 1,
          errorMessage: null,
        },
        ...initialData.recentFetchRuns,
      ],
    })

    mockCollectFeedFn.mockImplementation(
      async ({ data }: { data: { feedId: number } }) =>
        data.feedId === 1
          ? makeCollectResult({
              feedId: 1,
              addedCount: 0,
              skippedCount: 3,
            })
          : makeCollectResult({
              feedId: 2,
              addedCount: 7,
              skippedCount: 1,
            }),
    )
    mockGetDashboardDataFn.mockResolvedValue(refreshedData)

    render(<DashboardPage initialData={initialData} />)

    fireEvent.click(
      screen.getByRole('button', { name: /fetch all active feeds/i }),
    )

    await waitFor(() => {
      expect(mockCollectFeedFn).toHaveBeenCalledTimes(2)
    })
    expect(mockCollectFeedFn).toHaveBeenCalledWith({ data: { feedId: 1 } })
    expect(mockCollectFeedFn).toHaveBeenCalledWith({ data: { feedId: 2 } })
    expect(mockCollectFeedFn).not.toHaveBeenCalledWith({ data: { feedId: 3 } })

    const progressRegion = await screen.findByLabelText(/bulk fetch progress/i)
    expect(
      within(progressRegion).getByText(/2 \/ 2 completed/i),
    ).toBeInTheDocument()
    expect(
      within(progressRegion).getByText(/0 added, 3 skipped/i),
    ).toBeInTheDocument()
    expect(
      within(progressRegion).getByText(/7 added, 1 skipped/i),
    ).toBeInTheDocument()

    await waitFor(() => {
      expect(mockGetDashboardDataFn).toHaveBeenCalledTimes(1)
      expect(
        within(screen.getByTestId('metric-card-articles')).getByText('135'),
      ).toBeInTheDocument()
    })

    const feed1Row = screen.getByTestId('dashboard-feed-row-1')
    expect(
      within(feed1Row).getByLabelText('Latest Fetch Run succeeded'),
    ).toBeInTheDocument()
    expect(
      within(feed1Row).getByLabelText('Triggered manually'),
    ).toBeInTheDocument()
    expect(
      within(feed1Row).queryByLabelText('Latest Fetch Run failed'),
    ).not.toBeInTheDocument()
    expect(
      within(feed1Row).queryByLabelText('Triggered by Cron'),
    ).not.toBeInTheDocument()
    expect(
      within(feed1Row).queryByTitle('HTTP 503 Service Unavailable'),
    ).not.toBeInTheDocument()

    const feed2Row = screen.getByTestId('dashboard-feed-row-2')
    expect(
      within(feed2Row).getByLabelText('Latest Fetch Run succeeded'),
    ).toBeInTheDocument()
    expect(
      within(feed2Row).getByLabelText('Triggered manually'),
    ).toBeInTheDocument()
  })

  it('fetches an individual Feed via quick-fetch and refreshes Dashboard data when complete', async () => {
    const initialData = makeDashboardData()
    const refreshedData = makeDashboardData({
      metrics: {
        feeds: { total: 3, active: 2, disabled: 1 },
        articles: {
          total: 131,
          byStatus: { pending: 43, completed: 70, no_problem: 15, error: 3 },
        },
        saran: { generated: 200, manual: 45 },
      },
    })

    mockCollectFeedFn.mockResolvedValue(
      makeCollectResult({
        feedId: 1,
        addedCount: 3,
        skippedCount: 4,
        lastFetchedAt: new Date('2026-03-15T11:05:00.000Z'),
      }),
    )
    mockGetDashboardDataFn.mockResolvedValue(refreshedData)

    render(<DashboardPage initialData={initialData} />)

    const feedRow = screen.getByTestId('dashboard-feed-row-1')
    fireEvent.click(within(feedRow).getByRole('button', { name: /fetch now/i }))

    await waitFor(() => {
      expect(mockCollectFeedFn).toHaveBeenCalledWith({ data: { feedId: 1 } })
    })

    await waitFor(() => {
      expect(mockGetDashboardDataFn).toHaveBeenCalledTimes(1)
      expect(
        within(screen.getByTestId('metric-card-articles')).getByText('131'),
      ).toBeInTheDocument()
    })
    expect(
      within(screen.getByTestId('dashboard-feed-row-1')).getByText(
        /3 added, 4 skipped/i,
      ),
    ).toBeInTheDocument()
  })

  it('displays Bulk Fetch Progress as a floating bottom-right toast with minimize, expand, and post-completion dismiss', async () => {
    const initialData = makeDashboardData()
    let resolveFeed1!: (value: CollectFeedResult) => void
    let resolveFeed2!: (value: CollectFeedResult) => void

    mockCollectFeedFn.mockImplementation(
      ({ data }: { data: { feedId: number } }) =>
        new Promise<CollectFeedResult>((resolve) => {
          if (data.feedId === 1) {
            resolveFeed1 = resolve
          } else {
            resolveFeed2 = resolve
          }
        }),
    )
    mockGetDashboardDataFn.mockResolvedValue(initialData)

    render(<DashboardPage initialData={initialData} />)

    fireEvent.click(
      screen.getByRole('button', { name: /fetch all active feeds/i }),
    )

    const progressRegion = await screen.findByLabelText(/bulk fetch progress/i)
    expect(progressRegion).toHaveClass('fixed', 'bottom-4', 'right-4')
    expect(
      within(progressRegion).queryByRole('button', { name: /dismiss/i }),
    ).not.toBeInTheDocument()

    resolveFeed1(makeCollectResult({ feedId: 1, addedCount: 1, skippedCount: 0 }))
    resolveFeed2(makeCollectResult({ feedId: 2, addedCount: 2, skippedCount: 1 }))

    const dismissButton = await within(progressRegion).findByRole('button', {
      name: /dismiss/i,
    })

    fireEvent.click(
      within(progressRegion).getByRole('button', { name: /minimize/i }),
    )

    const minimizedRegion = screen.getByLabelText(/bulk fetch progress/i)
    expect(minimizedRegion).toHaveTextContent('Fetch: 2 / 2')
    expect(within(minimizedRegion).queryByRole('list')).not.toBeInTheDocument()

    fireEvent.click(
      within(minimizedRegion).getByRole('button', { name: /expand/i }),
    )

    const expandedRegion = screen.getByLabelText(/bulk fetch progress/i)
    expect(within(expandedRegion).getByRole('list')).toBeInTheDocument()
    expect(
      within(expandedRegion).getByText(/1 added, 0 skipped/i),
    ).toBeInTheDocument()

    fireEvent.click(
      within(expandedRegion).getByRole('button', { name: /dismiss/i }),
    )
    expect(dismissButton).not.toBeInTheDocument()
    expect(
      screen.queryByLabelText(/bulk fetch progress/i),
    ).not.toBeInTheDocument()
  })

  it('structures Dashboard for desktop viewport-fill with Quick-Fetch Feeds and Last Used Notebooks side by side', () => {
    render(<DashboardPage initialData={makeDashboardData()} />)

    const feedsCard = screen.getByLabelText(/quick-fetch feeds/i)
    const notebooksCard = screen.getByLabelText(/last used notebooks/i)
    expect(screen.queryByLabelText(/recent fetch runs/i)).not.toBeInTheDocument()
    const columns = feedsCard.parentElement
    expect(notebooksCard.parentElement).toBe(columns)
    expect(columns?.firstElementChild).toBe(feedsCard)
    expect(columns?.lastElementChild).toBe(notebooksCard)

    const feedsContent = screen
      .getByTestId('dashboard-feed-row-1')
      .closest('ul')?.parentElement
    expect(feedsContent).toHaveClass('flex-1', 'min-h-0', 'overflow-y-auto')

    expect(
      within(notebooksCard).getByText('Last Used Notebooks'),
    ).toBeInTheDocument()
    expect(
      within(notebooksCard).queryByText(
        'Notebooks behind the latest saved analysis runs.',
      ),
    ).not.toBeInTheDocument()
    expect(
      within(notebooksCard).getByRole('region', { name: 'Topics' }),
    ).toBeInTheDocument()
    expect(
      within(notebooksCard).getByRole('region', { name: 'Similarity' }),
    ).toBeInTheDocument()
  })

  it('displays an alert when refreshing Dashboard metrics fails after a fetch', async () => {
    const initialData = makeDashboardData()
    mockCollectFeedFn.mockResolvedValue(
      makeCollectResult({ feedId: 1, addedCount: 1, skippedCount: 0 }),
    )
    mockGetDashboardDataFn.mockRejectedValue(new Error('Database unavailable'))

    render(<DashboardPage initialData={initialData} />)

    const feedRow = screen.getByTestId('dashboard-feed-row-1')
    fireEvent.click(within(feedRow).getByRole('button', { name: /fetch now/i }))

    await waitFor(() => {
      expect(mockShowErrorToast).toHaveBeenCalledWith(
        'Database unavailable',
        expect.objectContaining({ id: 'dashboard-refresh-error' }),
      )
    })
  })

  it('renders the newest Topic Run and Similarity Run Notebooks in the Last Used Notebooks card', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-03-22T00:00:00.000Z'))
    const data = makeDashboardData({
      lastUsedNotebooks: {
        topic: {
          id: 12,
          notebook: 'Pemodelan_Topik_Saran_v2_Basa_DB.ipynb',
          notebookUrl: 'https://colab.research.google.com/drive/topic-v2',
          createdAt: new Date('2026-03-15T02:30:00.000Z'),
          saranCount: 245,
        },
        similarity: {
          id: 34,
          notebook: 'Pemetaan_Author_Topic_v10_qwen.ipynb',
          notebookUrl: 'https://colab.research.google.com/drive/similarity-v10',
          createdAt: new Date('2026-03-16T00:15:00.000Z'),
          topicRunId: 12,
        },
      },
    })

    render(<DashboardPage initialData={data} />)

    const card = screen.getByLabelText(/last used notebooks/i)
    expect(within(card).getByText('Last Used Notebooks')).toBeInTheDocument()
    const topicsSlot = within(card).getByLabelText('Topics')
    const similaritySlot = within(card).getByLabelText('Similarity')
    expect(topicsSlot).toBeInTheDocument()
    expect(similaritySlot).toBeInTheDocument()

    const topicTitle = within(topicsSlot).getByText(
      'Pemodelan_Topik_Saran_v2_Basa_DB.ipynb',
    )
    expect(topicTitle).toHaveAttribute(
      'title',
      'Pemodelan_Topik_Saran_v2_Basa_DB.ipynb',
    )
    const topicAge = within(topicsSlot).getByText('7 days ago')
    expect(topicAge).toHaveAttribute('title', '2026-03-15 10:30 GMT+8')

    const topicUrlLink = within(topicsSlot).getByRole('link', {
      name: /open pemodelan_topik_saran_v2_basa_db\.ipynb notebook in new tab/i,
    })
    expect(topicUrlLink).toHaveAttribute(
      'href',
      'https://colab.research.google.com/drive/topic-v2',
    )
    expect(topicUrlLink).toHaveAttribute('target', '_blank')
    expect(topicUrlLink).toHaveAttribute('rel', 'noreferrer')
    expect(topicUrlLink).toHaveClass('absolute', 'inset-0')
    expect(within(topicsSlot).queryByRole('button')).not.toBeInTheDocument()

    const topicRunLink = within(topicsSlot).getByRole('link', {
      name: /view topic run/i,
    })
    expect(topicRunLink).toHaveAttribute('href', '/topics?run=12')

    const similarityTitle = within(similaritySlot).getByText(
      'Pemetaan_Author_Topic_v10_qwen.ipynb',
    )
    expect(similarityTitle).toHaveAttribute(
      'title',
      'Pemetaan_Author_Topic_v10_qwen.ipynb',
    )
    const similarityAge = within(similaritySlot).getByText('6 days ago')
    expect(similarityAge).toHaveAttribute('title', '2026-03-16 08:15 GMT+8')

    const similarityUrlLink = within(similaritySlot).getByRole('link', {
      name: /open pemetaan_author_topic_v10_qwen\.ipynb notebook in new tab/i,
    })
    expect(similarityUrlLink).toHaveAttribute(
      'href',
      'https://colab.research.google.com/drive/similarity-v10',
    )
    expect(similarityUrlLink).toHaveAttribute('target', '_blank')
    expect(similarityUrlLink).toHaveAttribute('rel', 'noreferrer')
    expect(similarityUrlLink).toHaveClass('absolute', 'inset-0')
    expect(
      within(similaritySlot).queryByRole('button'),
    ).not.toBeInTheDocument()

    const similarityRunLink = within(similaritySlot).getByRole('link', {
      name: /view similarity run/i,
    })
    expect(similarityRunLink).toHaveAttribute('href', '/similarity?run=34')

    expect(
      within(card).queryByText(/no topic runs yet/i),
    ).not.toBeInTheDocument()
    expect(
      within(card).queryByText(/no similarity runs yet/i),
    ).not.toBeInTheDocument()
  })

  it('falls back to the run id heading and No URL in both slots when notebook fields are empty', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-03-22T00:00:00.000Z'))
    const data = makeDashboardData({
      lastUsedNotebooks: {
        topic: {
          id: 8,
          notebook: '',
          notebookUrl: '',
          createdAt: new Date('2026-03-20T09:05:00.000Z'),
          saranCount: 245,
        },
        similarity: {
          id: 18,
          notebook: '',
          notebookUrl: '',
          createdAt: new Date('2026-03-21T01:10:00.000Z'),
          topicRunId: 8,
        },
      },
    })

    render(<DashboardPage initialData={data} />)

    const card = screen.getByLabelText(/last used notebooks/i)
    const topicsSlot = within(card).getByLabelText('Topics')
    const similaritySlot = within(card).getByLabelText('Similarity')
    expect(within(topicsSlot).getByText('Topic Run #8')).toBeInTheDocument()
    expect(within(topicsSlot).getByText('2 days ago')).toBeInTheDocument()
    expect(within(topicsSlot).getByText('No URL')).toBeInTheDocument()
    expect(within(topicsSlot).getByRole('link')).toHaveAttribute(
      'href',
      '/topics?run=8',
    )

    expect(
      within(similaritySlot).getByText('Similarity Run #18'),
    ).toBeInTheDocument()
    expect(within(similaritySlot).getByText('Yesterday')).toBeInTheDocument()
    expect(within(similaritySlot).getByText('No URL')).toBeInTheDocument()
    expect(within(similaritySlot).getByRole('link')).toHaveAttribute(
      'href',
      '/similarity?run=18',
    )
    expect(within(card).queryAllByRole('link')).toHaveLength(2)
  })

  it('shows muted empty Topics and Similarity slots with no links when no runs exist', () => {
    render(<DashboardPage initialData={makeDashboardData()} />)

    const card = screen.getByLabelText(/last used notebooks/i)
    const topicsSlot = within(card).getByLabelText('Topics')
    const similaritySlot = within(card).getByLabelText('Similarity')
    expect(within(topicsSlot).getByText('Topics')).toBeInTheDocument()
    expect(
      within(similaritySlot).getByText('Similarity'),
    ).toBeInTheDocument()

    expect(
      within(topicsSlot).getByText('No Topic Runs yet.'),
    ).toBeInTheDocument()
    expect(
      within(similaritySlot).getByText('No Similarity Runs yet.'),
    ).toBeInTheDocument()
    expect(within(card).queryAllByRole('link')).toHaveLength(0)
  })

  it('always renders both slots with the same structure when only one source has runs', () => {
    const data = makeDashboardData({
      lastUsedNotebooks: {
        topic: {
          id: 5,
          notebook: 'Pemodelan_Topik_Saran_v2_Basa_DB.ipynb',
          notebookUrl: '',
          createdAt: new Date('2026-03-15T02:30:00.000Z'),
          saranCount: 245,
        },
        similarity: null,
      },
    })

    render(<DashboardPage initialData={data} />)

    const card = screen.getByLabelText(/last used notebooks/i)
    const topicsSlot = within(card).getByRole('region', { name: 'Topics' })
    const similaritySlot = within(card).getByRole('region', {
      name: 'Similarity',
    })
    expect(
      within(topicsSlot).getByText('Pemodelan_Topik_Saran_v2_Basa_DB.ipynb'),
    ).toBeInTheDocument()
    expect(
      within(similaritySlot).getByText('No Similarity Runs yet.'),
    ).toBeInTheDocument()
    expect(within(card).queryByText('No Topic Runs yet.')).not.toBeInTheDocument()
    expect(within(card).queryAllByRole('link')).toHaveLength(1)
  })

  it('caps runs older than 30 days at "last used 30+ days ago" and shows "Today" for same-day runs', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-03-22T00:00:00.000Z'))
    const data = makeDashboardData({
      lastUsedNotebooks: {
        topic: {
          id: 3,
          notebook: 'old.ipynb',
          notebookUrl: '',
          createdAt: new Date('2026-02-15T02:30:00.000Z'), // 35 GMT+8 days ago
          saranCount: 245,
        },
        similarity: {
          id: 4,
          notebook: 'fresh.ipynb',
          notebookUrl: '',
          createdAt: new Date('2026-03-21T16:00:00.000Z'), // 2026-03-22 00:00 GMT+8
          topicRunId: 3,
        },
      },
    })

    render(<DashboardPage initialData={data} />)

    const card = screen.getByLabelText(/last used notebooks/i)
    expect(
      within(within(card).getByLabelText('Topics')).getByText(
        'last used 30+ days ago',
      ),
    ).toBeInTheDocument()
    expect(
      within(within(card).getByLabelText('Similarity')).getByText('Today'),
    ).toBeInTheDocument()
  })
})
