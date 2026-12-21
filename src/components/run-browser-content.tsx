import type * as React from 'react'
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

interface RunBrowserContentProps<TRun> {
  entityName: string
  entityNamePlural: string
  emptyDescription: React.ReactNode
  runs: { items: Array<{ id: number }> }
  selectedRunId?: number
  selectedRun: TRun | null
  invalidRun?: string
  notFoundRunId: number | null
  isLoadingRun: boolean
  renderDetail: (run: TRun) => React.ReactNode
}

/**
 * Shared main-pane states for run-browsing pages: invalid id, empty list,
 * missing run, loading/selection prompts, and the selected run's detail view.
 */
export function RunBrowserContent<TRun>({
  entityName,
  entityNamePlural,
  emptyDescription,
  runs,
  selectedRunId,
  selectedRun,
  invalidRun,
  notFoundRunId,
  isLoadingRun,
  renderDetail,
}: RunBrowserContentProps<TRun>) {
  if (invalidRun !== undefined) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{entityName} not found</CardTitle>
          <CardDescription>
            The value <span className="font-mono">{invalidRun}</span> is not a
            valid {entityName} id. Choose a run from the sidebar.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  if (runs.items.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>No {entityNamePlural} yet</CardTitle>
          <CardDescription>{emptyDescription}</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  if (notFoundRunId !== null && notFoundRunId === selectedRunId) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{entityName} not found</CardTitle>
          <CardDescription>
            {entityName} #{notFoundRunId} does not exist. It may have been
            deleted. Choose another run from the sidebar.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  if (selectedRun) {
    return <div className="space-y-4">{renderDetail(selectedRun)}</div>
  }

  return (
    <Card>
      <CardHeader>
        <CardDescription>
          {isLoadingRun
            ? `Loading ${entityName}...`
            : `Select a ${entityName} to view its metadata.`}
        </CardDescription>
      </CardHeader>
    </Card>
  )
}
