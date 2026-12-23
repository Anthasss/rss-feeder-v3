import { RefreshCw, Sparkles } from 'lucide-react'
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
import { cn } from '@/lib/utils'
import type { DashboardData } from '@/server/dashboard'

interface DashboardSummaryCardsProps {
  metrics: DashboardData['metrics']
  activeFeedsCount: number
  isFetchingActiveFeeds: boolean
  isGeneratingSaran: boolean
  onFetchAllActive: () => void
  onGenerateSaran: () => void
}

/**
 * Renders the top-level Dashboard metric summary cards for Feeds, Articles,
 * Generated Saran, and Manual Saran, with the batch actions attached to the
 * cards they affect.
 */
export function DashboardSummaryCards({
  metrics,
  activeFeedsCount,
  isFetchingActiveFeeds,
  isGeneratingSaran,
  onFetchAllActive,
  onGenerateSaran,
}: DashboardSummaryCardsProps) {
  return (
    <TooltipProvider delayDuration={0}>
      <div className="grid shrink-0 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card data-testid="metric-card-feeds" className="relative">
          <CardHeader className="pr-14">
            <CardDescription>Total Feeds</CardDescription>
            <CardTitle className="font-mono text-3xl">
              {metrics.feeds.total}
            </CardTitle>
          </CardHeader>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                size="icon"
                className="absolute right-4 top-4 h-8 w-8"
                aria-label="Fetch All Active Feeds"
                disabled={
                  isFetchingActiveFeeds || activeFeedsCount === 0
                }
                onClick={onFetchAllActive}
              >
                <RefreshCw
                  className={cn(
                    'h-4 w-4',
                    isFetchingActiveFeeds && 'animate-spin',
                  )}
                  aria-hidden="true"
                />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Fetch All Active Feeds</TooltipContent>
          </Tooltip>
          <CardContent className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="font-mono text-foreground">
              {metrics.feeds.active} active
            </span>
            <span>·</span>
            <span className="font-mono">{metrics.feeds.disabled} disabled</span>
          </CardContent>
        </Card>

        <Card data-testid="metric-card-articles">
          <CardHeader>
            <CardDescription>Collected Articles</CardDescription>
            <CardTitle className="font-mono text-3xl">
              {metrics.articles.total}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Unique Articles stored across Feeds
          </CardContent>
        </Card>

        <Card data-testid="metric-card-generated-saran" className="relative">
          <CardHeader className="pr-14">
            <CardDescription>Generated Saran Collected</CardDescription>
            <CardTitle className="font-mono text-3xl">
              {metrics.saran.generated}
            </CardTitle>
          </CardHeader>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                size="icon"
                className="absolute right-4 top-4 h-8 w-8"
                aria-label="Generate Saran"
                disabled={isGeneratingSaran}
                onClick={onGenerateSaran}
              >
                <Sparkles
                  className={cn(
                    'h-4 w-4',
                    isGeneratingSaran && 'animate-pulse',
                  )}
                  aria-hidden="true"
                />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Generate Saran</TooltipContent>
          </Tooltip>
          <CardContent className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <span className="font-mono text-foreground">
              {metrics.articles.byStatus.completed} completed
            </span>
            <span>·</span>
            <span className="font-mono">
              {metrics.articles.byStatus.pending} pending
            </span>
            <span>·</span>
            <span className="font-mono">
              {metrics.articles.byStatus.no_problem} no_problem
            </span>
            <span>·</span>
            <span className="font-mono">
              {metrics.articles.byStatus.error} error
            </span>
          </CardContent>
        </Card>

        <Card data-testid="metric-card-manual-saran">
          <CardHeader>
            <CardDescription>Manual Saran Collected</CardDescription>
            <CardTitle className="font-mono text-3xl">
              {metrics.saran.manual}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Added via kotak saran app
          </CardContent>
        </Card>
      </div>
    </TooltipProvider>
  )
}
