import { Link } from '@tanstack/react-router'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  MousePointerClick,
  Power,
  PowerOff,
  RefreshCw,
  type LucideIcon,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { formatGmt8Timestamp } from '@/lib/date-time'
import type { FeedFetchProgress } from '@/lib/fanout-fetch'
import type {
  DashboardData,
  DashboardFeedItem,
  FeedLatestFetchRun,
} from '@/server/dashboard'

type BadgeVariant = 'default' | 'secondary' | 'destructive' | 'outline'

const FETCH_RUN_STATUS: Record<
  FeedLatestFetchRun['status'],
  { icon: LucideIcon; label: string; variant: BadgeVariant }
> = {
  success: {
    icon: CheckCircle2,
    label: 'Latest Fetch Run succeeded',
    variant: 'default',
  },
  error: {
    icon: AlertTriangle,
    label: 'Latest Fetch Run failed',
    variant: 'destructive',
  },
}

const FETCH_RUN_TRIGGER: Record<
  FeedLatestFetchRun['trigger'],
  { icon: LucideIcon; label: string }
> = {
  manual: { icon: MousePointerClick, label: 'Triggered manually' },
  cron: { icon: Clock, label: 'Triggered by Cron' },
}

interface FeedStatusIconProps {
  icon: LucideIcon
  label: string
  variant: BadgeVariant
}

function FeedStatusIcon({
  icon: Icon,
  label,
  variant,
}: FeedStatusIconProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge
          tabIndex={0}
          aria-label={label}
          variant={variant}
          className="h-6 w-6 shrink-0 cursor-default justify-center p-0"
        >
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        </Badge>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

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
    <TooltipProvider delayDuration={0}>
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
                const latestRun = feed.latestFetchRun
                const latestStatus = latestRun
                  ? FETCH_RUN_STATUS[latestRun.status]
                  : null
                const latestTrigger = latestRun
                  ? FETCH_RUN_TRIGGER[latestRun.trigger]
                  : null
                return (
                  <li
                    key={feed.id}
                    data-testid={`dashboard-feed-row-${feed.id}`}
                    className="flex flex-col gap-3 p-3 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <span className="block truncate font-medium text-foreground">
                        {feed.title}
                      </span>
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
                      {latestRun?.status === 'error' &&
                        latestRun.errorMessage &&
                        progress?.status !== 'failed' && (
                          <p
                            title={latestRun.errorMessage}
                            className="line-clamp-3 break-words border border-destructive/40 bg-destructive/10 px-2 py-1 font-mono text-xs text-destructive"
                          >
                            {latestRun.errorMessage}
                          </p>
                        )}
                    </div>
                    <div className="flex shrink-0 flex-row items-center gap-2 sm:flex-col sm:items-end">
                      <div
                        data-testid={`dashboard-feed-status-icons-${feed.id}`}
                        className="flex items-center gap-1.5"
                      >
                        <FeedStatusIcon
                          icon={feed.isActive ? Power : PowerOff}
                          label={feed.isActive ? 'Active' : 'Disabled'}
                          variant={feed.isActive ? 'default' : 'secondary'}
                        />
                        {latestStatus && latestTrigger && (
                          <>
                            <FeedStatusIcon
                              icon={latestStatus.icon}
                              label={latestStatus.label}
                              variant={latestStatus.variant}
                            />
                            <FeedStatusIcon
                              icon={latestTrigger.icon}
                              label={latestTrigger.label}
                              variant="outline"
                            />
                          </>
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
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </TooltipProvider>
  )
}
