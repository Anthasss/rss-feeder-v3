import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription } from '@/components/ui/card'
import { SimilarityRunMetadataCard } from '@/components/similarity/similarity-run-metadata-card'
import { History, RefreshCw } from 'lucide-react'
import { formatGmt8Timestamp } from '@/lib/date-time'
import { cn } from '@/lib/utils'
import type { SimilarityRunDetail, SimilarityRunSummary } from '@/server/similarity-runs-core'

interface SimilarityRunSidebarProps {
  selectedRun?: SimilarityRunDetail | null
  runs: SimilarityRunSummary[]
  selectedRunId?: number
  onSelectRun: (runId: number) => void
  hasMore?: boolean
  isLoadingMore?: boolean
  onLoadMore?: () => void
  /** Title to display in the sidebar header (e.g., "Similarity Run #5") */
  sidebarTitle: string
  /** Whether to show the history toggle button */
  showHistoryToggle?: boolean
  /** Current state of history view */
  isShowingHistory?: boolean
  /** Callback when history toggle is clicked */
  onToggleHistory?: () => void
  /** Whether the selected run can be refreshed */
  canRefresh?: boolean
  /** Whether a run is currently loading */
  isLoadingRun?: boolean
  /** Callback when refresh is clicked */
  onRefresh?: () => void
}

export function SimilarityRunSidebar({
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
  canRefresh = false,
  isLoadingRun = false,
  onRefresh,
}: SimilarityRunSidebarProps) {
  return (
    <Card className="h-full flex flex-col min-h-0" role="region" aria-label="Similarity Runs sidebar">
      <div className="flex-shrink-0 border-b border-border p-4 bg-card">
        <div className="flex items-center justify-between">
          <div>
            <h2 id="similarity-run-sidebar-title" className="text-sm font-semibold text-foreground">
              {onToggleHistory ? (
                <button
                  type="button"
                  className="cursor-pointer text-left hover:underline underline-offset-2"
                  onClick={onToggleHistory}
                  aria-expanded={isShowingHistory}
                >
                  {sidebarTitle}
                </button>
              ) : (
                sidebarTitle
              )}
            </h2>
            <CardDescription className="text-xs text-muted-foreground">
              {runs.length === 0
                ? 'No runs'
                : `${runs.length} ${runs.length === 1 ? 'run' : 'runs'}`}
            </CardDescription>
          </div>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-foreground"
              onClick={onRefresh}
              disabled={!canRefresh}
              aria-label="Refresh"
              title="Refresh run"
            >
              <RefreshCw
                className={cn('h-4 w-4', isLoadingRun && 'animate-spin')}
              />
            </Button>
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
      </div>

      <CardContent className="flex-1 overflow-hidden p-0">
        {isShowingHistory ? (
          runs.length === 0 ? (
            <div className="h-full flex items-center justify-center p-4">
              <p className="text-sm text-muted-foreground">
                No Similarity Runs saved yet.
              </p>
            </div>
          ) : (
            <div className="h-full overflow-y-auto">
              <ul aria-label="Similarity Runs" className="divide-y divide-border">
                {runs.map((run) => {
                  const isSelected = run.id === selectedRunId
                  return (
                    <li key={run.id}>
                      <button
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => onSelectRun(run.id)}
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
                        <span>{run.method}</span>
                        <span>{run.titleLanguage}</span>
                        <span>K={run.kTop}</span>
                        <span>TR#{run.topicRunId}</span>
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
            <SimilarityRunMetadataCard run={selectedRun} />
          </div>
        ) : (
          <div className="h-full flex items-center justify-center p-4">
            <p className="text-sm text-muted-foreground">
              Select a Similarity Run to view its metadata.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}