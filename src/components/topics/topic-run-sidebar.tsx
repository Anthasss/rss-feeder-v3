import * as React from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader } from '@/components/ui/card'
import { TopicRunMetadataCard } from '@/components/topics/topic-run-metadata-card'
import { ChevronDown, History } from 'lucide-react'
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

  const handleToggleHistory = (e: React.MouseEvent) => {
    e.stopPropagation()
    setIsShowingHistory((prev) => !prev)
  }

  const handleRunSelect = (runId: number) => {
    onSelectRun(runId)
    setIsShowingHistory(false)
  }

  return (
    <div className="lg:sticky lg:top-20 lg:h-[calc(100vh-5rem)] lg:overflow-y-auto space-y-6">
      <Card className="self-start h-full flex flex-col" role="region" aria-label="Topic Runs sidebar">
        <CardHeader className="flex-shrink-0 flex flex-row items-center justify-between space-y-0 pb-4">
          <div>
            <h2 id="topic-run-sidebar-title" className="text-sm font-semibold">
              {selectedRun ? `Topic Run #${selectedRun.id}` : 'Current Run'}
            </h2>
            <CardDescription className="text-xs">
              {runs.length === 0
                ? 'No runs'
                : `${runs.length} ${runs.length === 1 ? 'run' : 'runs'}`}
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-muted-foreground hover:text-foreground"
            onClick={handleToggleHistory}
            aria-label={isShowingHistory ? 'View metadata' : 'View run history'}
            title={isShowingHistory ? 'View metadata' : 'View run history'}
          >
            <History
              className={cn(
                'h-4 w-4 transition-transform',
                isShowingHistory ? 'text-primary' : '',
              )}
            />
          </Button>
        </CardHeader>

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
            <TopicRunMetadataCard run={selectedRun} />
          ) : (
            <p className="px-5 py-3 text-sm text-muted-foreground">
              Select a Topic Run to view its metadata.
            </p>
          )}
        </div>
      </Card>
    </div>
  )
}
