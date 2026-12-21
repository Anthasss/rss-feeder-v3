// NOTE: Router
import { createFileRoute } from '@tanstack/react-router'

// NOTE: Components
import { FetchRunFilterBar } from '@/components/history/fetch-run-filter-bar'
import { FetchRunTable } from '@/components/history/fetch-run-table'
import { PageHeader } from '@/components/page-header'
import { Card, CardHeader } from '@/components/ui/card'

// NOTE: Hooks
import { useFetchRunHistory } from '@/hooks/use-fetch-run-history'

// NOTE: Libraries, server functions & types
import type { Feed } from '@/db/schema'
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
  const {
    history,
    searchInput,
    setSearchInput,
    filters,
    expandedRunIds,
    isLoading,
    loadError,
    hasActiveFilters,
    loadPage,
    toggleExpandedRun,
    updateFilter,
    handleSearchSubmit,
    handleClearFilters,
  } = useFetchRunHistory(initialHistory)

  return (
    <div className="space-y-6">
      {/* NOTE: Page header at the top */}
      <PageHeader
        title="History"
        description="Audit manual and scheduled Fetch Runs, timings, and Article counts."
        actionsClassName="items-baseline"
      >
        <span>
          {history.totalCount} Fetch{' '}
          {history.totalCount === 1 ? 'Run' : 'Runs'} recorded
        </span>
        {isLoading && (
          <span className="font-mono text-xs text-primary">Loading...</span>
        )}
      </PageHeader>

      {/* NOTE: Load error banner below the header */}
      {loadError && (
        <div
          role="alert"
          className="border border-destructive bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {loadError}
        </div>
      )}

      {/* NOTE: Filters + Fetch Run table filling the rest of the page */}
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
