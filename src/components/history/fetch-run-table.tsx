import * as React from 'react'
import {
  DataTableShell,
  type DataTableColumn,
} from '@/components/data-table-shell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CardFooter } from '@/components/ui/card'
import { formatDuration, formatGmt8Timestamp } from '@/lib/date-time'
import type { ListFetchRunsResult } from '@/server/history-core'

const HISTORY_TABLE_COLUMNS: readonly DataTableColumn[] = [
  { label: 'Feed' },
  { label: 'Status' },
  { label: 'Trigger' },
  { label: 'Timestamp' },
  { label: 'Duration' },
  { label: 'Added', className: 'text-right' },
  { label: 'Skipped', className: 'text-right' },
  { label: 'Details', className: 'text-right' },
]

interface FetchRunTableProps {
  history: ListFetchRunsResult
  expandedRunIds: ReadonlySet<number>
  isLoading: boolean
  onToggleExpandedRun: (runId: number) => void
  onPageChange: (page: number) => void
}

/**
 * Renders the Fetch Run history table with expandable error details and
 * paginated footer controls.
 */
export function FetchRunTable({
  history,
  expandedRunIds,
  isLoading,
  onToggleExpandedRun,
  onPageChange,
}: FetchRunTableProps) {
  return (
    <>
      <DataTableShell
        isEmpty={history.items.length === 0}
        emptyMessage="No Fetch Runs found matching the current filters."
        columns={HISTORY_TABLE_COLUMNS}
      >
        {history.items.map((run) => {
          const hasError = run.status === 'error' || Boolean(run.errorMessage)
          const isExpanded = expandedRunIds.has(run.id)

          return (
            <React.Fragment key={run.id}>
              <tr className="border-b border-border last:border-b-0 hover:bg-muted/30">
                <td className="px-4 py-3 font-medium text-foreground">
                  {run.feedTitle}
                </td>
                <td className="px-4 py-3">
                  <Badge
                    variant={run.status === 'error' ? 'destructive' : 'default'}
                  >
                    {run.status}
                  </Badge>
                </td>
                <td className="px-4 py-3">
                  <Badge variant="outline">{run.trigger}</Badge>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-muted-foreground whitespace-nowrap">
                  {formatGmt8Timestamp(run.startedAt, '—')}
                </td>
                <td className="px-4 py-3 font-mono text-xs text-muted-foreground whitespace-nowrap">
                  {formatDuration(run.durationMs)}
                </td>
                <td className="px-4 py-3 text-right font-mono text-xs">
                  {run.addedCount}
                </td>
                <td className="px-4 py-3 text-right font-mono text-xs text-muted-foreground">
                  {run.skippedCount}
                </td>
                <td className="px-4 py-3 text-right">
                  {hasError ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-expanded={isExpanded}
                      onClick={() => onToggleExpandedRun(run.id)}
                    >
                      {isExpanded ? 'Hide error' : 'View error'}
                    </Button>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </td>
              </tr>
              {hasError && isExpanded && (
                <tr className="border-b border-border bg-destructive/5 last:border-b-0">
                  <td colSpan={8} className="px-4 py-3">
                    <div className="border border-destructive/30 bg-background p-3">
                      <div className="mb-1 text-xs font-medium uppercase tracking-wider text-destructive">
                        Error details
                      </div>
                      <pre className="whitespace-pre-wrap break-words font-mono text-xs text-foreground">
                        {run.errorMessage ?? 'Unknown error occurred.'}
                      </pre>
                    </div>
                  </td>
                </tr>
              )}
            </React.Fragment>
          )
        })}
      </DataTableShell>
      {history.totalPages > 0 && (
        <CardFooter className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
          <div className="text-xs text-muted-foreground">
            Page {history.page} of {history.totalPages} · {history.pageSize} per
            page
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isLoading || history.page <= 1}
              onClick={() => onPageChange(history.page - 1)}
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isLoading || history.page >= history.totalPages}
              onClick={() => onPageChange(history.page + 1)}
            >
              Next
            </Button>
          </div>
        </CardFooter>
      )}
    </>
  )
}
