import { Button } from '@/components/ui/button'
import { Card, CardDescription } from '@/components/ui/card'
import { TopicRunMetadataCard } from '@/components/topics/topic-run-metadata-card'
import { formatGmt8Timestamp } from '@/lib/date-time'
import { cn } from '@/lib/utils'
import type { TopicRunDetail, TopicRunSummary } from '@/server/topic-runs-core'

interface TopicRunSidebarProps {
  selectedRun?: TopicRunDetail | null
  runs: TopicRunSummary[]
  selectedRunId?: number
  onSelectRun: (runId: number) => void
  hasMore?: boolean
  isLoadingMore?: boolean
  onLoadMore?: () => void
}

export function TopicRunSidebar({
  selectedRun,
  runs,
  selectedRunId,
  onSelectRun,
  hasMore = false,
  isLoadingMore = false,
  onLoadMore,
}: TopicRunSidebarProps) {
  return (
    <div className="space-y-6">
      <Card className="self-start" role="region" aria-label="Topic Runs sidebar">
        <CardDescription>
          {runs.length} saved {runs.length === 1 ? 'run' : 'runs'}
        </CardDescription>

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
                      'flex w-full flex-wrap items-baseline gap-x-3 gap-y-1 border-l-2 px-5 py-3 text-left text-xs transition-colors',
                      isSelected
                        ? 'border-primary bg-secondary text-foreground'
                        : 'border-transparent text-muted-foreground hover:bg-secondary/40 hover:text-foreground',
                    )}
                  >
                    <span className="font-mono">
                      {formatGmt8Timestamp(run.createdAt)}
                    </span>
                    <span>{run.saranCount} Saran</span>
                    <span>
                      {run.numTopics} {run.numTopics === 1 ? 'topic' : 'topics'}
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

      {selectedRun && <TopicRunMetadataCard run={selectedRun} />}
    </div>
  )
}