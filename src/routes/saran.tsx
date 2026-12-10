import * as React from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { SaranFilterBar } from '@/components/saran/saran-filter-bar'
import {
  buildSaranFilterParams,
  DEFAULT_SARAN_FILTERS,
  type SaranFilterState,
} from '@/components/saran/saran-filters'
import { SaranHeader } from '@/components/saran/saran-header'
import { SaranTable } from '@/components/saran/saran-table'
import { Card } from '@/components/ui/card'
import type { Feed } from '@/db/schema'
import { getErrorMessage } from '@/lib/error'
import { SARAN_PAGE_SIZE } from '@/lib/page-sizes'
import { listFeedsFn } from '@/server/feeds'
import { listSaranFn, listSaranPersonasFn } from '@/server/saran'
import type { ListSaranInput, ListSaranResult } from '@/server/saran-core'

export const Route = createFileRoute('/saran')({
  loader: async () => {
    const [initialSaran, feeds, personas] = await Promise.all([
      listSaranFn({ data: { page: 1 } }),
      listFeedsFn(),
      listSaranPersonasFn(),
    ])
    return { initialSaran, feeds, personas }
  },
  component: SaranRouteComponent,
})

function SaranRouteComponent() {
  const { initialSaran, feeds, personas } = Route.useLoaderData()
  return (
    <SaranPage
      initialSaran={initialSaran}
      feeds={feeds}
      personas={personas}
    />
  )
}

const EMPTY_SARAN: ListSaranResult = {
  items: [],
  totalCount: 0,
  page: 1,
  pageSize: SARAN_PAGE_SIZE,
  totalPages: 0,
}

interface SaranPageProps {
  initialSaran?: ListSaranResult
  feeds?: Feed[]
  personas?: string[]
}

export function SaranPage({
  initialSaran = EMPTY_SARAN,
  feeds = [],
  personas = [],
}: SaranPageProps) {
  const [saranData, setSaranData] =
    React.useState<ListSaranResult>(initialSaran)
  const [searchInput, setSearchInput] = React.useState('')
  const [filters, setFilters] = React.useState<SaranFilterState>(
    DEFAULT_SARAN_FILTERS,
  )
  const [exportFilters, setExportFilters] = React.useState<SaranFilterState>(
    DEFAULT_SARAN_FILTERS,
  )
  const [isLoading, setIsLoading] = React.useState(false)
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const requestSeqRef = React.useRef(0)

  const hasActiveFilters =
    searchInput.trim().length > 0 ||
    filters.query.trim().length > 0 ||
    filters.feedId !== '' ||
    filters.persona !== ''

  async function loadPage(nextFilters: SaranFilterState, page: number) {
    const requestId = ++requestSeqRef.current
    setExportFilters(nextFilters)
    setIsLoading(true)
    setLoadError(null)

    const payload: ListSaranInput = {
      ...buildSaranFilterParams(nextFilters),
      page,
    }

    try {
      const result = await listSaranFn({ data: payload })
      if (requestId === requestSeqRef.current) {
        setSaranData(result)
      }
    } catch (error) {
      if (requestId === requestSeqRef.current) {
        setLoadError(getErrorMessage(error, 'Failed to load Saran.'))
      }
    } finally {
      if (requestId === requestSeqRef.current) {
        setIsLoading(false)
      }
    }
  }

  function updateFilter<K extends keyof SaranFilterState>(
    key: K,
    value: SaranFilterState[K],
  ) {
    const nextFilters = { ...filters, [key]: value }
    setFilters(nextFilters)
    void loadPage(nextFilters, 1)
  }

  function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextFilters = { ...filters, query: searchInput.trim() }
    setFilters(nextFilters)
    void loadPage(nextFilters, 1)
  }

  function handleClearFilters() {
    setSearchInput('')
    setFilters(DEFAULT_SARAN_FILTERS)
    void loadPage(DEFAULT_SARAN_FILTERS, 1)
  }

  return (
    <div className="space-y-6">
      <SaranHeader
        totalCount={saranData.totalCount}
        isLoading={isLoading}
        exportFilters={exportFilters}
      />

      {loadError && (
        <div
          role="alert"
          className="border border-destructive bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {loadError}
        </div>
      )}

      <Card>
        <SaranFilterBar
          searchInput={searchInput}
          filters={filters}
          feeds={feeds}
          personas={personas}
          isLoading={isLoading}
          hasActiveFilters={hasActiveFilters}
          onSearchInputChange={setSearchInput}
          onSearchSubmit={handleSearchSubmit}
          onFilterChange={updateFilter}
          onClearFilters={handleClearFilters}
        />
        <SaranTable
          saranData={saranData}
          isLoading={isLoading}
          onPageChange={(page) => void loadPage(filters, page)}
        />
      </Card>
    </div>
  )
}
