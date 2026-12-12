import * as React from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { TopicRunMetadataCard } from '@/components/topics/topic-run-metadata-card'
import { ChevronDown } from 'lucide-react'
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
  const [isShowingHistory, setIsShowingHistory] = React.useState(false)

  const handleTitleClick = () => {
    setIsShowingHistory(true)
  }

  const handleRunSelect = (runId: number) => {
    onSelectRun(runId)
    setIsShowingHistory(false)
  }

  return (
    <div className="space-y-6">
      <Card
        className="self-start sticky top-4 h-full min-h-[calc(100vh-2rem)]"
        role="region"
        aria-label="Topic Runs sidebar"
      >
        <div className="border-b border-border px-5 py-3">
          <h2
            id="topic-run-sidebar-title"
            className="flex items-center justify-between gap-2 cursor-pointer hover:bg-secondary/40 rounded-md text-sm font-semibold"
            onClick={handleTitleClick}
          >
            <span className="text-xs font-medium">
              {selectedRun ? `Topic Run #${selectedRun.id}` : 'Current Run'}
            </span>
            <ChevronDown
              className={cn(
                'h-4 w-4 transition-transform',
                isShowingHistory ? 'rotate-180' : '',
              )}
            />
          </h2>
          <p className="text-xs text-muted-foreground">
            {runs.length === 0
              ? 'No runs'
              : `${runs.length} ${runs.length === 1 ? 'run' : 'runs'}`}
          </p>
        </div>

        <div className="flex-1 overflow-y-auto">
          {isShowingHistory ? (
            runs.length === 0 ? (
              <p className="px-5 py-3 text-sm text-muted-foreground">
                No Topic Runs saved yet.
              </p>
            ) : (
              <>
                <ul aria-label="Topic Runs" className="divide-y divide-border">
                  {runs.map((run) => {
                    const isSelected = run.id === selectedRunId
                    return (
                      <li key={run.id}>
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => handleRunSelect(run.id)}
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
                {hasMore && (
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
              </>
            )
          ) : selectedRun ? (
            <div className="p-5">
              <TopicRunMetadataCard run={selectedRun} />
            </div>
          ) : (
            <p className="px-5 py-3 text-sm text-muted-foreground">
              Select a Topic Run to view its metadata.
            </p>
          )}
        </div>

        {runs.length > 0 && hasMore && !isShowingHistory && (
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
    </div>
  )
}
