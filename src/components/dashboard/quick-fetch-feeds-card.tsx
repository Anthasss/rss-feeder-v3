import { Link } from '@tanstack/react-router'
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
import { formatGmt8Timestamp } from '@/lib/date-time'
import type { FeedFetchProgress } from '@/lib/fanout-fetch'
import type { DashboardData, DashboardFeedItem } from '@/server/dashboard'

interface QuickFetchFeedsCardProps {
  feeds: DashboardFeedItem[]
  progressByFeedId: Record<number, FeedFetchProgress>
  isBulkFetching: boolean
  onFetchFeed: (feed: DashboardFeedItem) => void
  recentFetchRuns: DashboardData['recentFetchRuns']
}

/**
 * Renders the scrollable Quick-Fetch Feeds card allowing immediate manual
 * collection of individual Feeds.
 */
export function QuickFetchFeedsCard({
  feeds,
  progressByFeedId,
  isBulkFetching,
  onFetchFeed,
  recentFetchRuns,
}: QuickFetchFeedsCardProps) {
  const succeededCount = recentFetchRuns.filter(
    (run) => run.status === 'success',
  ).length
  const failedCount = recentFetchRuns.filter(
    (run) => run.status === 'error',
  ).length

  return (
    <Card
      aria-label="Quick-Fetch Feeds"
      className="flex flex-col min-h-0 lg:flex-1"
    >
      <CardHeader className="flex shrink-0 flex-row items-center justify-between gap-2">
        <div>
          <CardTitle>Quick-Fetch Feeds</CardTitle>
          <CardDescription>
            Pull updates from an individual Feed immediately.
          </CardDescription>
          {recentFetchRuns.length > 0 ? (
            <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
              <span className="font-mono text-foreground">
                {succeededCount} succeeded
              </span>
              <span>·</span>
              <span className="font-mono">{failedCount} failed</span>
            </div>
          ) : (
            <div className="mt-1 text-xs text-muted-foreground">
              No recent Fetch Runs yet.
            </div>
          )}
        </div>
        <Button asChild variant="ghost" size="sm">
          <Link to="/feeds">
            Manage Feeds
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Button>
      </CardHeader>
      <CardContent className="flex-1 min-h-0 overflow-y-auto">
        {feeds.length === 0 ? (
          <div className="border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            No Feeds configured yet. Add an RSS or Atom Feed to start
            collecting Articles.
          </div>
        ) : (
          <ul className="divide-y divide-border border border-border">
            {feeds.map((feed) => {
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
                      <Badge variant={feed.isActive ? 'default' : 'secondary'}>
                        {feed.isActive ? 'Active' : 'Disabled'}
                      </Badge>
                    </div>
                    <div className="truncate font-mono text-xs text-muted-foreground">
                      {feed.url}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span>
                          Last fetched:{' '}
                          <span className="font-mono">
                            {formatGmt8Timestamp(feed.lastFetchedAt, 'Never')}
                          </span>
                        </span>
                        {feed.latestFetchRun && (
                          <>
                            <Badge
                              variant={
                                feed.latestFetchRun.status === 'success'
                                  ? 'default'
                                  : 'destructive'
                              }
                            >
                              {feed.latestFetchRun.status}
                            </Badge>
                            <Badge variant="outline">
                              {feed.latestFetchRun.trigger}
                            </Badge>
                          </>
                        )}
                      </span>
                      {progress?.status === 'succeeded' && (
                        <span className="font-mono text-primary">
                          · {progress.addedCount} added, {progress.skippedCount}{' '}
                          skipped
                        </span>
                      )}
                      {progress?.status === 'failed' && (
                        <span className="font-mono text-destructive">
                          · {progress.errorMessage ?? 'Fetch failed'}
                        </span>
                      )}
                    </div>
                    {feed.latestFetchRun?.status === 'error' &&
                      feed.latestFetchRun.errorMessage &&
                      progress?.status !== 'failed' && (
                        <p
                          title={feed.latestFetchRun.errorMessage}
                          className="line-clamp-3 break-words border border-destructive/40 bg-destructive/10 px-2 py-1 font-mono text-xs text-destructive"
                        >
                          {feed.latestFetchRun.errorMessage}
                        </p>
                      )}
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isFetching || isBulkFetching}
                    onClick={() => onFetchFeed(feed)}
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
  )
}
