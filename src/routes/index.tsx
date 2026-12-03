import * as React from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight, RefreshCw } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { useFanoutFetch } from '@/hooks/use-fanout-fetch'
import { formatGmt8Timestamp } from '@/lib/date-time'
import type { FeedFetchProgress } from '@/lib/fanout-fetch'
import {
  getDashboardDataFn,
  type DashboardData,
  type DashboardFeedItem,
} from '@/server/dashboard'

export const Route = createFileRoute('/')({
  loader: async () => getDashboardDataFn(),
  component: DashboardRouteComponent,
})

function DashboardRouteComponent() {
  const initialData = Route.useLoaderData()
  return <DashboardPage initialData={initialData} />
}

function formatDuration(durationMs: number | null): string {
  if (durationMs === null || durationMs === undefined) return '—'
  if (durationMs < 1000) return `${durationMs} ms`
  return `${(durationMs / 1000).toFixed(1)} s`
}

export interface DashboardPageProps {
  initialData: DashboardData
}

export function DashboardPage({ initialData }: DashboardPageProps) {
  const [data, setData] = React.useState<DashboardData>(initialData)
  const [refreshError, setRefreshError] = React.useState<string | null>(null)

  React.useEffect(() => {
    setData(initialData)
  }, [initialData])

  const {
    progressByFeedId,
    bulkFeedIds,
    isBulkFetching,
    fetchSingleFeed,
    fetchAllActiveFeeds,
    clearBulkProgress,
  } = useFanoutFetch()

  const refreshDashboard = React.useCallback(async () => {
    try {
      setRefreshError(null)
      const latest = await getDashboardDataFn()
      setData(latest)
    } catch (error) {
      setRefreshError(
        error instanceof Error && error.message.trim()
          ? error.message
          : 'Unable to refresh Dashboard metrics.',
      )
    }
  }, [])

  async function handleFetchAllActive() {
    const summary = await fetchAllActiveFeeds(data.feeds)
    if (summary) {
      await refreshDashboard()
    }
  }

  async function handleFetchSingle(feed: DashboardFeedItem) {
    await fetchSingleFeed(feed)
    await refreshDashboard()
  }

  const bulkProgressItems = React.useMemo(
    () =>
      bulkFeedIds
        .map((id) => progressByFeedId[id])
        .filter((item): item is FeedFetchProgress => Boolean(item)),
    [bulkFeedIds, progressByFeedId],
  )

  const bulkCompletedCount = React.useMemo(
    () =>
      bulkProgressItems.filter(
        (item) => item.status === 'succeeded' || item.status === 'failed',
      ).length,
    [bulkProgressItems],
  )

  const recentSuccessCount = React.useMemo(
    () =>
      data.recentFetchRuns.filter((run) => run.status === 'success').length,
    [data.recentFetchRuns],
  )

  const recentErrorCount = React.useMemo(
    () => data.recentFetchRuns.filter((run) => run.status === 'error').length,
    [data.recentFetchRuns],
  )

  return (
    <div className="flex flex-col gap-6 lg:flex-1 lg:min-h-0">
      <div className="flex shrink-0 flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Overview of subscribed Feeds, collected Articles, and recent Fetch
            Runs.
          </p>
        </div>
        <Button
          type="button"
          variant="default"
          size="default"
          disabled={isBulkFetching || data.metrics.feeds.active === 0}
          onClick={() => void handleFetchAllActive()}
        >
          <RefreshCw
            className={`h-4 w-4 ${isBulkFetching ? 'animate-spin' : ''}`}
          />
          {isBulkFetching
            ? 'Fetching Active Feeds...'
            : 'Fetch All Active Feeds'}
        </Button>
      </div>

      {refreshError && (
        <p
          role="alert"
          className="shrink-0 border border-destructive/50 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {refreshError}
        </p>
      )}

      <div className="grid shrink-0 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card data-testid="metric-card-feeds">
          <CardHeader>
            <CardDescription>Total Feeds</CardDescription>
            <CardTitle className="font-mono text-3xl">
              {data.metrics.feeds.total}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="font-mono text-foreground">
              {data.metrics.feeds.active} active
            </span>
            <span>·</span>
            <span className="font-mono">
              {data.metrics.feeds.disabled} disabled
            </span>
          </CardContent>
        </Card>

        <Card data-testid="metric-card-articles">
          <CardHeader>
            <CardDescription>Collected Articles</CardDescription>
            <CardTitle className="font-mono text-3xl">
              {data.metrics.articles.total}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Unique Articles stored across Feeds
          </CardContent>
        </Card>

        <Card data-testid="metric-card-saran">
          <CardHeader>
            <CardDescription>Collected Saran</CardDescription>
            <CardTitle className="font-mono text-3xl">
              {data.metrics.saran.total}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <span className="font-mono text-foreground">
              {data.metrics.articles.byStatus.completed} completed
            </span>
            <span>·</span>
            <span className="font-mono">
              {data.metrics.articles.byStatus.pending} pending
            </span>
            <span>·</span>
            <span className="font-mono">
              {data.metrics.articles.byStatus.no_problem} no_problem
            </span>
            <span>·</span>
            <span className="font-mono">
              {data.metrics.articles.byStatus.error} error
            </span>
          </CardContent>
        </Card>

        <Card data-testid="metric-card-fetch-runs">
          <CardHeader>
            <CardDescription>Recent Fetch Runs</CardDescription>
            <CardTitle className="font-mono text-3xl">
              {data.recentFetchRuns.length}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center gap-2 text-xs text-muted-foreground">
            {data.recentFetchRuns.length === 0 ? (
              <span>Manual and scheduled Fetch Run executions</span>
            ) : (
              <>
                <span className="font-mono text-foreground">
                  {recentSuccessCount} succeeded
                </span>
                <span>·</span>
                <span className="font-mono">{recentErrorCount} failed</span>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {bulkProgressItems.length > 0 && (
        <section
          aria-label="Bulk fetch progress"
          className="border border-border bg-secondary/30 p-4"
        >
          <div className="mb-3 flex items-center justify-between gap-2 border-b border-border pb-2">
            <div className="text-xs font-medium uppercase tracking-wider text-foreground">
              Bulk Fetch Progress ({bulkCompletedCount} /{' '}
              {bulkProgressItems.length} completed)
            </div>
            {!isBulkFetching && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={clearBulkProgress}
              >
                Dismiss
              </Button>
            )}
          </div>
          <ul className="space-y-1.5 text-xs">
            {bulkProgressItems.map((item) => (
              <li
                key={item.feedId}
                className="flex flex-wrap items-center justify-between gap-2 border border-border/60 bg-background px-3 py-2"
              >
                <span className="font-medium text-foreground">
                  {item.feedTitle}
                </span>
                {item.status === 'pending' && (
                  <span className="font-mono text-muted-foreground">
                    Pending
                  </span>
                )}
                {item.status === 'fetching' && (
                  <span className="font-mono text-primary">Fetching...</span>
                )}
                {item.status === 'succeeded' && (
                  <span className="font-mono text-foreground">
                    {item.addedCount} added, {item.skippedCount} skipped
                  </span>
                )}
                {item.status === 'failed' && (
                  <span className="font-mono text-destructive">
                    {item.errorMessage ?? 'Unable to fetch Feed.'}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-6 lg:flex-1 lg:min-h-0 lg:grid-cols-2 lg:grid-rows-[minmax(0,1fr)]">
        <Card aria-label="Quick-Fetch Feeds" className="flex flex-col min-h-0">
          <CardHeader className="flex shrink-0 flex-row items-center justify-between gap-2">
            <div>
              <CardTitle>Quick-Fetch Feeds</CardTitle>
              <CardDescription>
                Pull updates from an individual Feed immediately.
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link to="/feeds">
                Manage Feeds
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="flex-1 min-h-0 overflow-y-auto">
            {data.feeds.length === 0 ? (
              <div className="border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                No Feeds configured yet. Add an RSS or Atom Feed to start
                collecting Articles.
              </div>
            ) : (
              <ul className="divide-y divide-border border border-border">
                {data.feeds.map((feed) => {
                  const progress = progressByFeedId[feed.id]
                  const isFetching = progress?.status === 'fetching'
                  return (
                    <li
                      key={feed.id}
                      data-testid={`dashboard-feed-row-${feed.id}`}
                      className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate font-medium text-foreground">
                            {feed.title}
                          </span>
                          <Badge
                            variant={feed.isActive ? 'default' : 'secondary'}
                          >
                            {feed.isActive ? 'Active' : 'Disabled'}
                          </Badge>
                        </div>
                        <div className="truncate font-mono text-xs text-muted-foreground">
                          {feed.url}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <span>
                            Last fetched:{' '}
                            <span className="font-mono">
                              {formatGmt8Timestamp(feed.lastFetchedAt, 'Never')}
                            </span>
                          </span>
                          {progress?.status === 'succeeded' && (
                            <span className="font-mono text-primary">
                              · {progress.addedCount} added,{' '}
                              {progress.skippedCount} skipped
                            </span>
                          )}
                          {progress?.status === 'failed' && (
                            <span className="font-mono text-destructive">
                              · {progress.errorMessage ?? 'Fetch failed'}
                            </span>
                          )}
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isFetching || isBulkFetching}
                        onClick={() => void handleFetchSingle(feed)}
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`}
                        />
                        {isFetching ? 'Fetching...' : 'Fetch Now'}
                      </Button>
                    </li>
                  )
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card aria-label="Recent Fetch Runs" className="flex flex-col min-h-0">
          <CardHeader className="flex shrink-0 flex-row items-center justify-between gap-2">
            <div>
              <CardTitle>Recent Fetch Runs</CardTitle>
              <CardDescription>
                Latest manual and scheduled collection activity.
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link to="/history">
                View History
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="flex-1 min-h-0 overflow-y-auto">
            {data.recentFetchRuns.length === 0 ? (
              <div className="border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                No Fetch Runs recorded yet. Trigger a manual fetch or wait for
                the daily Cron run.
              </div>
            ) : (
              <ul className="divide-y divide-border border border-border">
                {data.recentFetchRuns.map((run) => (
                  <li key={run.id} className="space-y-1.5 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-foreground">
                        {run.feedTitle}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Badge
                          variant={
                            run.status === 'success' ? 'default' : 'destructive'
                          }
                        >
                          {run.status}
                        </Badge>
                        <Badge variant="outline">{run.trigger}</Badge>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-muted-foreground">
                      <span>
                        {formatGmt8Timestamp(run.startedAt, 'Never')} ·{' '}
                        {formatDuration(run.durationMs)}
                      </span>
                      <span className="text-foreground">
                        {run.addedCount} added, {run.skippedCount} skipped
                      </span>
                    </div>
                    {run.errorMessage && (
                      <p
                        title={run.errorMessage}
                        className="line-clamp-3 break-words border border-destructive/40 bg-destructive/10 px-2 py-1 font-mono text-xs text-destructive"
                      >
                        {run.errorMessage}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
