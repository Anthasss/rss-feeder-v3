import { Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { formatDuration, formatGmt8Timestamp } from '@/lib/date-time'
import type { DashboardData } from '@/server/dashboard'

interface RecentFetchRunsCardProps {
  runs: DashboardData['recentFetchRuns']
}

/**
 * Renders the scrollable Recent Fetch Runs card summarizing latest manual and
 * scheduled collection executions.
 */
export function RecentFetchRunsCard({ runs }: RecentFetchRunsCardProps) {
  return (
    <Card aria-label="Recent Fetch Runs" className="flex flex-col min-h-0">
      <CardHeader className="flex shrink-0 flex-row items-center justify-between gap-2">
        <div>
          <CardTitle>Recent Fetch Runs</CardTitle>
          <CardDescription>
            Latest manual and scheduled collection activity.
          </CardDescription>
        </div>
        <Button asChild variant="ghost" size="sm">
          <Link to="/feed-history">
            View Feed History
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Button>
      </CardHeader>
      <CardContent className="flex-1 min-h-0 overflow-y-auto">
        {runs.length === 0 ? (
          <div className="border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            No Fetch Runs recorded yet. Trigger a manual fetch or wait for the
            daily Cron run.
          </div>
        ) : (
          <ul className="divide-y divide-border border border-border">
            {runs.map((run) => (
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
                    {formatDuration(run.durationMs, 1)}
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
  )
}
