import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import type { DashboardData } from '@/server/dashboard'

interface DashboardSummaryCardsProps {
  metrics: DashboardData['metrics']
}

/**
 * Renders the top-level Dashboard metric summary cards for Feeds, Articles,
 * Generated Saran, and Manual Saran.
 */
export function DashboardSummaryCards({
  metrics,
}: DashboardSummaryCardsProps) {
  return (
    <div className="grid shrink-0 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Card data-testid="metric-card-feeds">
        <CardHeader>
          <CardDescription>Total Feeds</CardDescription>
          <CardTitle className="font-mono text-3xl">
            {metrics.feeds.total}
          </CardTitle>
        </CardHeader>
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

      <Card data-testid="metric-card-generated-saran">
        <CardHeader>
          <CardDescription>Generated Saran Collected</CardDescription>
          <CardTitle className="font-mono text-3xl">
            {metrics.saran.generated}
          </CardTitle>
        </CardHeader>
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
  )
}
