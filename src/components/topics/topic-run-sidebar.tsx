import * as React from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription } from '@/components/ui/card'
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
  /** Title to display in the sidebar header (e.g., "Topic Run #5") */
  sidebarTitle: string
  /** Whether to show the history toggle button */
  showHistoryToggle?: boolean
  /** Current state of history view */
  isShowingHistory?: boolean
  /** Callback when history toggle is clicked */
  onToggleHistory?: () => void
}

export function TopicRunSidebar({
  selectedRun,
  runs,
  selectedRunId,
  onSelectRun,
  hasMore = false,
  isLoadingMore = false,
  onLoadMore,
  sidebarTitle,
  showHistoryToggle = true,
  isShowingHistory = false,
  onToggleHistory,
}: TopicRunSidebarProps) {
  const handleRunSelect = (runId: number) => {
    onSelectRun(runId)
    // Auto-close history when a run is selected
    // Note: parent handles the state, this is just a callback
  }

  return (
    <Card className="lg:sticky lg:top-[var(--header-height,5.5rem)] lg:h-[calc(100vh-var(--header-height,5.5rem))] flex flex-col" role="region" aria-label="Topic Runs sidebar">
      <div className="flex-shrink-0 border-b border-border p-4 bg-card">
        <div className="flex items-center justify-between">
          <div>
            <h2 id="topic-run-sidebar-title" className="text-sm font-semibold text-foreground">
              {sidebarTitle}
            </h2>
            <CardDescription className="text-xs text-muted-foreground">
              {runs.length === 0
                ? 'No runs'
                : `${runs.length} ${runs.length === 1 ? 'run' : 'runs'}`}
            </CardDescription>
          </div>
          {showHistoryToggle && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-foreground"
              onClick={onToggleHistory}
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
          )}
        </div>
      </div>

      <CardContent className="flex-1 overflow-hidden p-0">
        {isShowingHistory ? (
          runs.length === 0 ? (
            <div className="h-full flex items-center justify-center p-4">
              <p className="text-sm text-muted-foreground">
                No Topic Runs saved yet.
              </p>
            </div>
          ) : (
            <div className="h-full overflow-y-auto">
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
                          'flex w-full flex-wrap items-baseline gap-x-3 gap-y-1 border-l-2 px-4 py-2.5 text-left text-xs transition-colors',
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
                <div className="border-t border-border p-3 sticky bottom-0 bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60">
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
            </div>
          )
        ) : selectedRun ? (
          <div className="h-full overflow-y-auto">
            {/* TopicRunMetadataCard without its own CardHeader */}
            <TopicRunMetadataCard run={selectedRun} hideHeader />
          </div>
        ) : (
          <div className="h-full flex items-center justify-center p-4">
            <p className="text-sm text-muted-foreground">
              Select a Topic Run to view its metadata.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}