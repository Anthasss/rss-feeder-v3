// NOTE: Router
import { createFileRoute } from '@tanstack/react-router'

// NOTE: Components
import {
  PublicationsFilterBar,
  type PublicationsFilterState,
  type PublicationsSortBy,
  type PublicationsSortOrder,
} from '@/components/publications/publications-filter-bar'
import { PublicationsTable } from '@/components/publications/publications-table'
import { TitleLanguageToggle } from '@/components/publications/title-language-toggle'
import { PageHeader } from '@/components/page-header'
import { Card, CardHeader } from '@/components/ui/card'

// NOTE: Hooks
import { usePublicationsPage } from '@/hooks/use-publications-page'

// NOTE: Libraries, server functions & types
import { parsePositiveInt } from '@/lib/parse-positive-int'
import type { TitleLanguage } from '@/lib/publication-title'
import {
  getSintaPublicationFilterOptionsFn,
  listAllSintaPublicationsFn,
} from '@/server/sinta-authors'
import type {
  ListAllSintaPublicationsResult,
  SintaPublicationFilterOptions,
} from '@/server/sinta-authors-core'

export interface PublicationsSearch {
  page?: number
  titleLanguage?: Exclude<TitleLanguage, 'original'>
  query?: string
  department?: string
  year?: number
  sortBy?: Exclude<PublicationsSortBy, 'author'>
  sortOrder?: Exclude<PublicationsSortOrder, 'asc'>
}

function parsePositiveIntSearchParam(value: unknown): number | undefined {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value > 0 ? value : undefined
  }
  // NOTE: Require a bare integer so partially numeric values like "2abc" or
  // "2.5" are treated as malformed instead of being truncated.
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
    return parsePositiveInt(value.trim())
  }
  return undefined
}

function parseStringSearchParam(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

function parseTitleLanguageSearchParam(
  value: unknown,
): Exclude<TitleLanguage, 'original'> | undefined {
  return value === 'indonesian' || value === 'english' ? value : undefined
}

function parseSortBySearchParam(
  value: unknown,
): Exclude<PublicationsSortBy, 'author'> | undefined {
  return value === 'year' || value === 'department' ? value : undefined
}

function parseSortOrderSearchParam(
  value: unknown,
): Exclude<PublicationsSortOrder, 'asc'> | undefined {
  return value === 'desc' ? value : undefined
}

/**
 * Normalizes the Publications page URL search params. Defaults are represented
 * by absent params: page 1, original title language, no search text, no
 * department or year, sorted by author ascending. Invalid values are returned
 * as explicit `undefined`: the router merges this result over the raw URL
 * search, so an omitted key would otherwise survive with its invalid value and
 * reach the loader or the page controls.
 */
export function parsePublicationsSearch(
  search: Record<string, unknown>,
): PublicationsSearch {
  return {
    page: parsePositiveIntSearchParam(search.page),
    titleLanguage: parseTitleLanguageSearchParam(search.titleLanguage),
    query: parseStringSearchParam(search.query),
    department: parseStringSearchParam(search.department),
    year: parsePositiveIntSearchParam(search.year),
    sortBy: parseSortBySearchParam(search.sortBy),
    sortOrder: parseSortOrderSearchParam(search.sortOrder),
  }
}

/**
 * Drops department and year filters that no longer exist in the data (for
 * example a department that was deleted after the link was shared), so a stale
 * URL opens the default view instead of a confusing empty list. When a filter
 * is dropped the page is reset too, because the result set changed underneath
 * the requested page.
 */
export function normalizePublicationsSearch(
  search: PublicationsSearch,
  filterOptions: SintaPublicationFilterOptions,
): PublicationsSearch {
  const normalized: PublicationsSearch = { ...search }
  let droppedFilter = false
  if (
    normalized.department !== undefined &&
    !filterOptions.departments.includes(normalized.department)
  ) {
    delete normalized.department
    droppedFilter = true
  }
  if (
    normalized.year !== undefined &&
    !filterOptions.years.includes(normalized.year)
  ) {
    delete normalized.year
    droppedFilter = true
  }
  if (droppedFilter) {
    delete normalized.page
  }
  return normalized
}

/**
 * Expands the compact URL search params into the full filter state the page
 * controls render, applying the defaults.
 */
export function publicationsFiltersFromSearch(
  search: PublicationsSearch,
): PublicationsFilterState {
  return {
    query: search.query ?? '',
    department: search.department ?? null,
    year: search.year ?? null,
    sortBy: search.sortBy ?? 'author',
    sortOrder: search.sortOrder ?? 'asc',
  }
}

function publicationsFiltersToSearch(
  filters: PublicationsFilterState,
): PublicationsSearch {
  const search: PublicationsSearch = {}
  const query = filters.query.trim()
  if (query) search.query = query
  if (filters.department) search.department = filters.department
  if (filters.year !== null) search.year = filters.year
  if (filters.sortBy !== 'author') search.sortBy = filters.sortBy
  if (filters.sortOrder !== 'asc') search.sortOrder = filters.sortOrder
  return search
}

export const Route = createFileRoute('/publications')({
  validateSearch: (search: Record<string, unknown>): PublicationsSearch =>
    parsePublicationsSearch(search),
  loaderDeps: ({ search }) => ({
    page: search.page ?? 1,
    query: search.query,
    department: search.department,
    year: search.year,
    sortBy: search.sortBy,
    sortOrder: search.sortOrder,
  }),
  loader: async ({ deps }) => {
    const [listedPublications, filterOptions] = await Promise.all([
      listAllSintaPublicationsFn({ data: deps }),
      getSintaPublicationFilterOptionsFn(),
    ])
    // NOTE: Re-query only when the URL carried stale department/year values,
    // keeping the common path parallel.
    const normalizedSearch = normalizePublicationsSearch(deps, filterOptions)
    const isStale =
      normalizedSearch.department !== deps.department ||
      normalizedSearch.year !== deps.year
    const initialPublications = isStale
      ? await listAllSintaPublicationsFn({ data: normalizedSearch })
      : listedPublications
    return { initialPublications, filterOptions }
  },
  component: PublicationsRouteComponent,
})

function PublicationsRouteComponent() {
  const { initialPublications, filterOptions } = Route.useLoaderData()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()

  return (
    <PublicationsPage
      initialPublications={initialPublications}
      initialFilterOptions={filterOptions}
      titleLanguage={search.titleLanguage ?? 'original'}
      filters={publicationsFiltersFromSearch(
        normalizePublicationsSearch(search, filterOptions),
      )}
      onFilterChange={(filters) => {
        void navigate({
          search: {
            titleLanguage: search.titleLanguage,
            ...publicationsFiltersToSearch(filters),
          },
        })
      }}
      onPageChange={(page) => {
        void navigate({
          search: { ...search, page: page <= 1 ? undefined : page },
        })
      }}
      onTitleLanguageChange={(titleLanguage) => {
        void navigate({
          search: {
            ...search,
            titleLanguage:
              titleLanguage === 'original' ? undefined : titleLanguage,
          },
        })
      }}
    />
  )
}

export interface PublicationsPageProps {
  initialPublications?: ListAllSintaPublicationsResult
  initialFilterOptions?: SintaPublicationFilterOptions
  titleLanguage?: TitleLanguage
  filters?: PublicationsFilterState
  onFilterChange?: (filters: PublicationsFilterState) => void
  onPageChange?: (page: number) => void
  onTitleLanguageChange?: (titleLanguage: TitleLanguage) => void
}

export function PublicationsPage({
  initialPublications,
  initialFilterOptions,
  titleLanguage = 'original',
  filters,
  onFilterChange,
  onPageChange,
  onTitleLanguageChange,
}: PublicationsPageProps) {
  const {
    publications,
    filterOptions,
    searchInput,
    setSearchInput,
    filters: activeFilters,
    isLoading,
    hasActiveFilters,
    handleFilterChange,
    handleSearchSubmit,
    handleClearFilters,
    handlePageChange,
  } = usePublicationsPage({
    initialPublications,
    initialFilterOptions,
    filters,
    onPageChange,
    onFilterChange,
  })

  return (
    <div className="space-y-6">
      {/* NOTE: Page header at the top */}
      <PageHeader
        title="SINTA Publications"
        description="Browse SINTA publication records imported from the SINTA database."
        actionsClassName="items-baseline"
      >
        <span>
          {publications.totalCount} Publication
          {publications.totalCount === 1 ? '' : 's'}
        </span>
        {isLoading && (
          <span className="font-mono text-xs text-primary">Loading...</span>
        )}
      </PageHeader>

      {/* NOTE: Display controls: title language only changes how rows render */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground">Title language</span>
        <TitleLanguageToggle
          value={titleLanguage}
          onChange={(next) => onTitleLanguageChange?.(next)}
        />
      </div>

      {/* NOTE: Filters + publications table in the main content area */}
      <Card>
        <CardHeader className="border-b border-border">
          <PublicationsFilterBar
            searchInput={searchInput}
            filters={activeFilters}
            departments={filterOptions.departments}
            years={filterOptions.years}
            isLoading={isLoading}
            hasActiveFilters={hasActiveFilters}
            onSearchInputChange={setSearchInput}
            onSearchSubmit={handleSearchSubmit}
            onFilterChange={handleFilterChange}
            onClearFilters={handleClearFilters}
          />
        </CardHeader>
        <PublicationsTable
          publications={publications}
          titleLanguage={titleLanguage}
          isLoading={isLoading}
          onPageChange={handlePageChange}
        />
      </Card>
    </div>
  )
}
