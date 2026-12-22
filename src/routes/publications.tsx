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
  if (typeof value === 'string') {
    return parsePositiveInt(value)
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
 * department or year, sorted by author ascending. Invalid values are dropped
 * so stale links still open a sensible view.
 */
export function parsePublicationsSearch(
  search: Record<string, unknown>,
): PublicationsSearch {
  const result: PublicationsSearch = {}
  const page = parsePositiveIntSearchParam(search.page)
  if (page !== undefined) result.page = page
  const titleLanguage = parseTitleLanguageSearchParam(search.titleLanguage)
  if (titleLanguage !== undefined) result.titleLanguage = titleLanguage
  const query = parseStringSearchParam(search.query)
  if (query !== undefined) result.query = query
  const department = parseStringSearchParam(search.department)
  if (department !== undefined) result.department = department
  const year = parsePositiveIntSearchParam(search.year)
  if (year !== undefined) result.year = year
  const sortBy = parseSortBySearchParam(search.sortBy)
  if (sortBy !== undefined) result.sortBy = sortBy
  const sortOrder = parseSortOrderSearchParam(search.sortOrder)
  if (sortOrder !== undefined) result.sortOrder = sortOrder
  return result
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
    const [initialPublications, filterOptions] = await Promise.all([
      listAllSintaPublicationsFn({ data: deps }),
      getSintaPublicationFilterOptionsFn(),
    ])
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
      filters={publicationsFiltersFromSearch(search)}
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
