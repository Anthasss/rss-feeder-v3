import * as React from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Trash2 } from 'lucide-react'
import { DeleteSaranDialog } from '@/components/saran/delete-saran-dialog'
import { DeleteSaranResultToast } from '@/components/saran/delete-saran-result-toast'
import { SaranFilterBar } from '@/components/saran/saran-filter-bar'
import {
  buildSaranFilterParams,
  DEFAULT_SARAN_FILTERS,
  type SaranFilterState,
} from '@/components/saran/saran-filters'
import { SaranHeader } from '@/components/saran/saran-header'
import { SaranTable } from '@/components/saran/saran-table'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import type { Feed } from '@/db/schema'
import { getErrorMessage } from '@/lib/error'
import { SARAN_PAGE_SIZE } from '@/lib/page-sizes'
import { listFeedsFn } from '@/server/feeds'
import { listSaranFn, listSaranPersonasFn } from '@/server/saran'
import type {
  ListSaranInput,
  ListSaranResult,
  ManualSaranRecord,
  SaranDeleteResult,
  SaranScope,
} from '@/server/saran-core'

export interface SaranSearch {
  scope?: SaranScope
}

/**
 * Normalizes the Saran page URL search params. Generated is the default, so it
 * is represented by an absent `scope` param.
 */
export function parseSaranSearch(
  search: Record<string, unknown>,
): SaranSearch {
  return search.scope === 'manual' ? { scope: 'manual' } : {}
}

export const Route = createFileRoute('/saran')({
  validateSearch: (search: Record<string, unknown>) => parseSaranSearch(search),
  loaderDeps: ({ search }) => ({ scope: search.scope ?? 'generated' }),
  loader: async ({ deps }) => {
    const scope = deps.scope
    const isManual = scope === 'manual'
    const [initialSaran, feeds, personas] = await Promise.all([
      listSaranFn({ data: { scope, page: 1 } }),
      isManual ? Promise.resolve([] as Feed[]) : listFeedsFn(),
      isManual ? Promise.resolve([]) : listSaranPersonasFn(),
    ])
    return { initialSaran, feeds, personas, scope }
  },
  component: SaranRouteComponent,
})

function SaranRouteComponent() {
  const { initialSaran, feeds, personas, scope } = Route.useLoaderData()
  const navigate = Route.useNavigate()

  return (
    <SaranPage
      key={scope}
      initialSaran={initialSaran}
      feeds={feeds}
      personas={personas}
      scope={scope}
      onScopeChange={(next) => {
        void navigate({
          search: next === 'manual' ? { scope: 'manual' } : {},
        })
      }}
    />
  )
}

const EMPTY_SARAN: ListSaranResult = {
  scope: 'generated',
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
  scope?: SaranScope
  onScopeChange?: (scope: SaranScope) => void
}

export function SaranPage({
  initialSaran = EMPTY_SARAN,
  feeds = [],
  personas = [],
  scope = 'generated',
  onScopeChange,
}: SaranPageProps) {
  const [saranData, setSaranData] =
    React.useState<ListSaranResult>(initialSaran)
  const [searchInput, setSearchInput] = React.useState('')
  const [filters, setFilters] = React.useState<SaranFilterState>(
    DEFAULT_SARAN_FILTERS,
  )
  const [isLoading, setIsLoading] = React.useState(false)
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const [deletingSaranItems, setDeletingSaranItems] = React.useState<
    ManualSaranRecord[]
  >([])
  const [isRefreshingAfterDelete, setIsRefreshingAfterDelete] =
    React.useState(false)
  const [deleteResult, setDeleteResult] =
    React.useState<SaranDeleteResult | null>(null)
  const [selectedIds, setSelectedIds] = React.useState<Set<number>>(
    () => new Set(),
  )
  const requestSeqRef = React.useRef(0)

  React.useEffect(() => {
    setSaranData(initialSaran)
    setSelectedIds(new Set())
  }, [initialSaran])

  // The dialog being open counts as pending too, so every delete control is
  // disabled while a request is in flight or a confirmation is unresolved.
  const isDeletePending =
    deletingSaranItems.length > 0 || isRefreshingAfterDelete

  const hasActiveFilters =
    searchInput.trim().length > 0 ||
    filters.query.trim().length > 0 ||
    (scope === 'manual'
      ? filters.from !== '' || filters.to !== ''
      : filters.feedId !== '' || filters.persona !== '')

  async function loadPage(
    nextFilters: SaranFilterState,
    page: number,
  ): Promise<ListSaranResult | null> {
    if (
      nextFilters.from &&
      nextFilters.to &&
      nextFilters.from > nextFilters.to
    ) {
      setLoadError('From date must be on or before To date.')
      return null
    }

    const requestId = ++requestSeqRef.current
    // Selection is page-scoped: any list reload invalidates it.
    setSelectedIds(new Set())
    setIsLoading(true)
    setLoadError(null)

    const payload: ListSaranInput = {
      scope,
      ...buildSaranFilterParams(nextFilters, scope),
      page,
    }

    try {
      const result = await listSaranFn({ data: payload })
      if (requestId !== requestSeqRef.current) return null
      setSaranData(result)
      return result
    } catch (error) {
      if (requestId === requestSeqRef.current) {
        setLoadError(getErrorMessage(error, 'Failed to load Saran.'))
      }
      return null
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

  function handleScopeChange(next: SaranScope) {
    if (next === scope) return
    setSelectedIds(new Set())
    // The route remounts SaranPage with key={scope}, so filter state resets
    // there instead of being cleared here.
    onScopeChange?.(next)
  }

  function handleDeleteSelected() {
    if (saranData.scope !== 'manual') return
    const items = saranData.items.filter((item) => selectedIds.has(item.id))
    if (items.length > 0) {
      setDeletingSaranItems(items)
    }
  }

  async function handleSaranDeleted(result: SaranDeleteResult) {
    setDeleteResult(result)
    setIsRefreshingAfterDelete(true)
    try {
      // Reload first, then decide from the actual page instead of predicting
      // from stale rows: ids reported missing (or deleted concurrently) also
      // empty a page. An emptied page steps back one page.
      const reloaded = await loadPage(filters, saranData.page)
      if (reloaded && reloaded.items.length === 0 && reloaded.page > 1) {
        await loadPage(filters, reloaded.page - 1)
      }
    } finally {
      setIsRefreshingAfterDelete(false)
    }
  }

  return (
    <div className="space-y-6">
      <SaranHeader totalCount={saranData.totalCount} isLoading={isLoading} />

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
          scope={scope}
          searchInput={searchInput}
          filters={filters}
          feeds={feeds}
          personas={personas}
          isLoading={isLoading}
          hasActiveFilters={hasActiveFilters}
          selectionAction={
            selectedIds.size > 0 ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                aria-label={`Delete ${selectedIds.size} selected Saran`}
                disabled={isDeletePending}
                onClick={handleDeleteSelected}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                ({selectedIds.size})
              </Button>
            ) : null
          }
          onScopeChange={handleScopeChange}
          onSearchInputChange={setSearchInput}
          onSearchSubmit={handleSearchSubmit}
          onFilterChange={updateFilter}
          onClearFilters={handleClearFilters}
        />
        <SaranTable
          saranData={saranData}
          isLoading={isLoading}
          isDeleting={isDeletePending}
          selectedIds={selectedIds}
          onSelectedIdsChange={setSelectedIds}
          onPageChange={(page) => void loadPage(filters, page)}
          onDeleteSaran={(item) => setDeletingSaranItems([item])}
        />
      </Card>

      <DeleteSaranDialog
        items={deletingSaranItems}
        onClose={() => setDeletingSaranItems([])}
        onDeleted={(result) => void handleSaranDeleted(result)}
      />

      {deleteResult && (
        <DeleteSaranResultToast
          result={deleteResult}
          onDismiss={() => setDeleteResult(null)}
        />
      )}
    </div>
  )
}
