import * as React from 'react'
import { createFileRoute } from '@tanstack/react-router'
import {
  DEFAULT_FETCH_RUN_FILTERS,
  FetchRunFilterBar,
  type FetchRunFilterState,
} from '@/components/history/fetch-run-filter-bar'
import { FetchRunTable } from '@/components/history/fetch-run-table'
import { Card, CardHeader } from '@/components/ui/card'
import type { Feed } from '@/db/schema'
import { getErrorMessage } from '@/lib/error'
import { FETCH_RUNS_PAGE_SIZE } from '@/lib/page-sizes'
import { listFeedsFn } from '@/server/feeds'
import { listFetchRunsFn } from '@/server/history'
import type { ListFetchRunsResult } from '@/server/history-core'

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

const EMPTY_HISTORY: ListFetchRunsResult = {
  items: [],
  totalCount: 0,
  page: 1,
  pageSize: FETCH_RUNS_PAGE_SIZE,
  totalPages: 0,
}

interface HistoryPageProps {
  initialHistory?: ListFetchRunsResult
  feeds?: Feed[]
}

export function HistoryPage({
  initialHistory = EMPTY_HISTORY,
  feeds = [],
}: HistoryPageProps) {
  const [history, setHistory] =
    React.useState<ListFetchRunsResult>(initialHistory)
  const [searchInput, setSearchInput] = React.useState('')
  const [filters, setFilters] = React.useState<FetchRunFilterState>(
    DEFAULT_FETCH_RUN_FILTERS,
  )
  const [expandedRunIds, setExpandedRunIds] = React.useState<Set<number>>(
    () => new Set(),
  )
  const [isLoading, setIsLoading] = React.useState(false)
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const requestSeqRef = React.useRef(0)

  const hasActiveFilters =
    filters.query !== '' ||
    filters.feedId !== '' ||
    filters.status !== 'all' ||
    filters.from !== '' ||
    filters.to !== ''

  async function loadPage(nextFilters: FetchRunFilterState, page: number) {
    const requestId = ++requestSeqRef.current
    setIsLoading(true)
    setLoadError(null)

    try {
      const result = await listFetchRunsFn({
        data: {
          query: nextFilters.query || undefined,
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

  function updateFilter<K extends keyof FetchRunFilterState>(
    key: K,
    value: FetchRunFilterState[K],
  ) {
    const nextFilters = { ...filters, [key]: value }
    setFilters(nextFilters)
    void loadPage(nextFilters, 1)
  }

  function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    updateFilter('query', searchInput.trim())
  }

  function handleClearFilters() {
    setSearchInput('')
    setFilters(DEFAULT_FETCH_RUN_FILTERS)
    void loadPage(DEFAULT_FETCH_RUN_FILTERS, 1)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">History</h1>
          <p className="text-sm text-muted-foreground">
            Audit manual and scheduled Fetch Runs, timings, and Article counts.
          </p>
        </div>
        <div className="flex items-baseline gap-2.5 text-sm text-muted-foreground">
          <span>
            {history.totalCount} Fetch{' '}
            {history.totalCount === 1 ? 'Run' : 'Runs'} recorded
          </span>
          {isLoading && (
            <span className="font-mono text-xs text-primary">Loading...</span>
          )}
        </div>
      </div>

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
          <FetchRunFilterBar
            searchInput={searchInput}
            filters={filters}
            feeds={feeds}
            isLoading={isLoading}
            hasActiveFilters={hasActiveFilters}
            onSearchInputChange={setSearchInput}
            onSearchSubmit={handleSearchSubmit}
            onFilterChange={updateFilter}
            onClearFilters={handleClearFilters}
          />
        </CardHeader>
        <FetchRunTable
          history={history}
          expandedRunIds={expandedRunIds}
          isLoading={isLoading}
          onToggleExpandedRun={toggleExpandedRun}
          onPageChange={(page) => void loadPage(filters, page)}
        />
      </Card>
    </div>
  )
}
