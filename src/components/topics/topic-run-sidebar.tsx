import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { formatGmt8Timestamp } from '@/lib/date-time'
import { cn } from '@/lib/utils'
import type { TopicRunSummary } from '@/server/topic-runs-core'

interface TopicRunSidebarProps {
  runs: TopicRunSummary[]
  selectedRunId?: number
  onSelectRun: (runId: number) => void
  hasMore?: boolean
  isLoadingMore?: boolean
  onLoadMore?: () => void
}

export function TopicRunSidebar({
  runs,
  selectedRunId,
  onSelectRun,
  hasMore = false,
  isLoadingMore = false,
  onLoadMore,
}: TopicRunSidebarProps) {
  return (
    <Card className="self-start">
      <CardHeader className="border-b border-border">
        <CardTitle className="text-sm">Topic Runs</CardTitle>
        <CardDescription>
          {runs.length} saved {runs.length === 1 ? 'run' : 'runs'}
        </CardDescription>
      </CardHeader>

      {runs.length === 0 ? (
        <p className="p-5 text-sm text-muted-foreground">
          No Topic Runs saved yet.
        </p>
      ) : (
        <ul aria-label="Topic Runs" className="divide-y divide-border">
          {runs.map((run) => {
            const isSelected = run.id === selectedRunId
            return (
              <li key={run.id}>
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onSelectRun(run.id)}
                  className={cn(
                    'flex w-full flex-col gap-1 border-l-2 px-5 py-3 text-left text-sm transition-colors',
                    isSelected
                      ? 'border-primary bg-secondary text-foreground'
                      : 'border-transparent text-muted-foreground hover:bg-secondary/40 hover:text-foreground',
                  )}
                >
                  <span className="font-mono text-xs">
                    {formatGmt8Timestamp(run.createdAt)}
                  </span>
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                    <span>{run.saranCount} Saran</span>
                    <span>
                      {run.numTopics} {run.numTopics === 1 ? 'topic' : 'topics'}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {runs.length > 0 && hasMore && (
        <div className="border-t border-border p-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full"
            disabled={isLoadingMore}
            onClick={onLoadMore}
          >
            Load more
          </Button>
        </div>
      )}
    </Card>
  )
}
