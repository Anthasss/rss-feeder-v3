import * as React from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import type { Feed } from '@/db/schema'
import { listFeedsFn } from '@/server/feeds'
import { listFetchRunsFn } from '@/server/history'
import {
  FETCH_RUNS_PAGE_SIZE,
  type FetchRunStatus,
  type ListFetchRunsResult,
} from '@/server/history-core'

export const Route = createFileRoute('/history')({
  loader: async () => {
    const [initialHistory, feeds] = await Promise.all([
      listFetchRunsFn({ data: { page: 1 } }),
      listFeedsFn(),
    ])
    return { initialHistory, feeds }
  },
  component: HistoryRouteComponent,
})

function HistoryRouteComponent() {
  const { initialHistory, feeds } = Route.useLoaderData()
  return <HistoryPage initialHistory={initialHistory} feeds={feeds} />
}

const INPUT_CLASS =
  'flex h-9 w-full rounded-none border border-input bg-background px-3 py-1 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50'

function formatTimestamp(value: Date | string | null | undefined): string {
  if (!value) return '—'
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`
}

function formatDuration(durationMs: number | null | undefined): string {
  if (durationMs === null || durationMs === undefined) return '—'
  if (durationMs < 1000) return `${durationMs} ms`
  return `${(durationMs / 1000).toFixed(2)} s`
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message
  }
  return fallback
}

interface FilterState {
  feedId: string
  status: 'all' | FetchRunStatus
  from: string
  to: string
}

const DEFAULT_FILTERS: FilterState = {
  feedId: '',
  status: 'all',
  from: '',
  to: '',
}

const EMPTY_HISTORY: ListFetchRunsResult = {
  items: [],
  totalCount: 0,
  page: 1,
  pageSize: FETCH_RUNS_PAGE_SIZE,
  totalPages: 0,
}

export interface HistoryPageProps {
  initialHistory?: ListFetchRunsResult
  feeds?: Feed[]
}

export function HistoryPage({
  initialHistory = EMPTY_HISTORY,
  feeds = [],
}: HistoryPageProps) {
  const [history, setHistory] =
    React.useState<ListFetchRunsResult>(initialHistory)
  const [filters, setFilters] = React.useState<FilterState>(DEFAULT_FILTERS)
  const [expandedRunIds, setExpandedRunIds] = React.useState<Set<number>>(
    () => new Set(),
  )
  const [isLoading, setIsLoading] = React.useState(false)
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const requestSeqRef = React.useRef(0)

  const hasActiveFilters =
    filters.feedId !== '' ||
    filters.status !== 'all' ||
    filters.from !== '' ||
    filters.to !== ''

  async function loadPage(nextFilters: FilterState, page: number) {
    const requestId = ++requestSeqRef.current
    setIsLoading(true)
    setLoadError(null)

    try {
      const result = await listFetchRunsFn({
        data: {
          feedId: nextFilters.feedId ? Number(nextFilters.feedId) : undefined,
          status: nextFilters.status === 'all' ? undefined : nextFilters.status,
          from: nextFilters.from || undefined,
          to: nextFilters.to || undefined,
          page,
        },
      })
      if (requestId === requestSeqRef.current) {
        setHistory(result)
        setExpandedRunIds(new Set())
      }
    } catch (error) {
      if (requestId === requestSeqRef.current) {
        setLoadError(getErrorMessage(error, 'Failed to load Fetch Runs.'))
      }
    } finally {
      if (requestId === requestSeqRef.current) {
        setIsLoading(false)
      }
    }
  }

  function toggleExpandedRun(runId: number) {
    setExpandedRunIds((prev) => {
      const next = new Set(prev)
      if (next.has(runId)) {
        next.delete(runId)
      } else {
        next.add(runId)
      }
      return next
    })
  }

  function updateFilter<K extends keyof FilterState>(
    key: K,
    value: FilterState[K],
  ) {
    const nextFilters = { ...filters, [key]: value }
    setFilters(nextFilters)
    void loadPage(nextFilters, 1)
  }

  function handleClearFilters() {
    setFilters(DEFAULT_FILTERS)
    void loadPage(DEFAULT_FILTERS, 1)
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-4">
        <h1 className="text-2xl font-semibold tracking-tight">History</h1>
        <p className="text-sm text-muted-foreground">
          Audit manual and scheduled Fetch Runs, timings, and Article counts.
        </p>
      </div>

      <Card>
        <CardHeader className="border-b border-border">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <CardTitle>Filter Fetch Runs</CardTitle>
              <CardDescription>
                Narrow Fetch Runs by Feed, status, and date range.
              </CardDescription>
            </div>
            {hasActiveFilters && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleClearFilters}
              >
                Clear filters
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="pt-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <label
                htmlFor="history-feed-filter"
                className="block text-xs font-medium uppercase tracking-wider text-muted-foreground"
              >
                Feed
              </label>
              <select
                id="history-feed-filter"
                className={INPUT_CLASS}
                value={filters.feedId}
                onChange={(e) => updateFilter('feedId', e.target.value)}
              >
                <option value="">All Feeds</option>
                {feeds.map((feed) => (
                  <option key={feed.id} value={String(feed.id)}>
                    {feed.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="history-status-filter"
                className="block text-xs font-medium uppercase tracking-wider text-muted-foreground"
              >
                Status
              </label>
              <select
                id="history-status-filter"
                className={INPUT_CLASS}
                value={filters.status}
                onChange={(e) =>
                  updateFilter(
                    'status',
                    e.target.value as 'all' | FetchRunStatus,
                  )
                }
              >
                <option value="all">All</option>
                <option value="success">success</option>
                <option value="error">error</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="history-from-filter"
                className="block text-xs font-medium uppercase tracking-wider text-muted-foreground"
              >
                From
              </label>
              <input
                id="history-from-filter"
                type="date"
                className={INPUT_CLASS}
                value={filters.from}
                onChange={(e) => updateFilter('from', e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="history-to-filter"
                className="block text-xs font-medium uppercase tracking-wider text-muted-foreground"
              >
                To
              </label>
              <input
                id="history-to-filter"
                type="date"
                className={INPUT_CLASS}
                value={filters.to}
                onChange={(e) => updateFilter('to', e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {loadError && (
        <div
          role="alert"
          className="border border-destructive bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {loadError}
        </div>
      )}

      <Card>
        <CardHeader className="border-b border-border">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Fetch Runs</CardTitle>
              <CardDescription>
                {history.totalCount} Fetch{' '}
                {history.totalCount === 1 ? 'Run' : 'Runs'} recorded
              </CardDescription>
            </div>
            {isLoading && (
              <span className="text-xs text-muted-foreground">Loading...</span>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {history.items.length === 0 ? (
            <div className="p-6 text-sm text-muted-foreground">
              No Fetch Runs found matching the current filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-3 font-medium">Feed</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Trigger</th>
                    <th className="px-4 py-3 font-medium">Timestamp</th>
                    <th className="px-4 py-3 font-medium">Duration</th>
                    <th className="px-4 py-3 font-medium text-right">Added</th>
                    <th className="px-4 py-3 font-medium text-right">
                      Skipped
                    </th>
                    <th className="px-4 py-3 font-medium text-right">
                      Details
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {history.items.map((run) => {
                    const hasError =
                      run.status === 'error' || Boolean(run.errorMessage)
                    const isExpanded = expandedRunIds.has(run.id)

                    return (
                      <React.Fragment key={run.id}>
                        <tr className="border-b border-border last:border-b-0 hover:bg-muted/30">
                          <td className="px-4 py-3 font-medium text-foreground">
                            {run.feedTitle}
                          </td>
                          <td className="px-4 py-3">
                            <Badge
                              variant={
                                run.status === 'error'
                                  ? 'destructive'
                                  : 'default'
                              }
                            >
                              {run.status}
                            </Badge>
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant="outline">{run.trigger}</Badge>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-muted-foreground whitespace-nowrap">
                            {formatTimestamp(run.startedAt)}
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
                                onClick={() => toggleExpandedRun(run.id)}
                              >
                                {isExpanded ? 'Hide error' : 'View error'}
                              </Button>
                            ) : (
                              <span className="text-xs text-muted-foreground">
                                —
                              </span>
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
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
        {history.totalPages > 0 && (
          <CardFooter className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
            <div className="text-xs text-muted-foreground">
              Page {history.page} of {history.totalPages} · {history.pageSize}{' '}
              per page
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isLoading || history.page <= 1}
                onClick={() => void loadPage(filters, history.page - 1)}
              >
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isLoading || history.page >= history.totalPages}
                onClick={() => void loadPage(filters, history.page + 1)}
              >
                Next
              </Button>
            </div>
          </CardFooter>
        )}
      </Card>
    </div>
  )
}
