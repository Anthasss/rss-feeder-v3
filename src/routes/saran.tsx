// NOTE: Router
import { createFileRoute } from '@tanstack/react-router'

// NOTE: Components
import { DeleteSaranDialog } from '@/components/saran/delete-saran-dialog'
import { SaranFilterBar } from '@/components/saran/saran-filter-bar'
import { SaranHeader } from '@/components/saran/saran-header'
import { SaranTable } from '@/components/saran/saran-table'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

// NOTE: Hooks
import { useSaranPage } from '@/hooks/use-saran-page'

// NOTE: Libraries, server functions & types
import { Trash2 } from 'lucide-react'
import type { Feed } from '@/db/schema'
import { SARAN_PAGE_SIZE } from '@/lib/page-sizes'
import { listFeedsFn } from '@/server/feeds'
import { listSaranFn, listSaranPersonasFn } from '@/server/saran'
import type { ListSaranResult, SaranScope } from '@/server/saran-core'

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
  const {
    saranData,
    searchInput,
    setSearchInput,
    filters,
    isLoading,
    loadError,
    deletingSaranItems,
    setDeletingSaranItems,
    isDeletePending,
    selectedIds,
    setSelectedIds,
    hasActiveFilters,
    loadPage,
    updateFilter,
    handleSearchSubmit,
    handleClearFilters,
    handleScopeChange,
    handleDeleteSelected,
    handleSaranDeleted,
  } = useSaranPage(initialSaran, scope, onScopeChange)

  return (
    <div className="space-y-6">
      {/* NOTE: Page header at the top */}
      <SaranHeader totalCount={saranData.totalCount} isLoading={isLoading} />

      {/* NOTE: Load error banner below the header */}
      {loadError && (
        <div
          role="alert"
          className="border border-destructive bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {loadError}
        </div>
      )}

      {/* NOTE: Filters + Saran table filling the rest of the page */}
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

      {/* NOTE: Delete confirmation dialog as a modal overlay */}
      <DeleteSaranDialog
        items={deletingSaranItems}
        onClose={() => setDeletingSaranItems([])}
        onDeleted={(result) => void handleSaranDeleted(result)}
      />
    </div>
  )
}
