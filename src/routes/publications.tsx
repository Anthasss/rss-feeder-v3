// NOTE: Router
import { createFileRoute, redirect } from '@tanstack/react-router'

// NOTE: Components
import { PublicationsFilterBar } from '@/components/publications/publications-filter-bar'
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
  defaultPublicationsFilters,
  isPublicationSortKey,
  publicationsFiltersFromSearch,
  publicationsFiltersToSearch,
  type PublicationSortKey,
  type PublicationSortOrder,
  type PublicationsFilterState,
  type PublicationsSearchState,
} from '@/lib/publication-filters'
import {
  getSintaPublicationFilterOptionsFn,
  listAllSintaPublicationsFn,
} from '@/server/sinta-authors'
import type {
  ListAllSintaPublicationsResult,
  SintaPublicationFilterOptions,
} from '@/server/sinta-authors-core'

export interface PublicationsSearch extends PublicationsSearchState {
  page?: number
  titleLanguage?: Exclude<TitleLanguage, 'original'>
}

function parseStrictPositiveIntParam(value: unknown): number | undefined {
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
): Exclude<PublicationSortKey, 'author'> | undefined {
  return isPublicationSortKey(value) && value !== 'author' ? value : undefined
}

function parseSortOrderSearchParam(
  value: unknown,
): Exclude<PublicationSortOrder, 'asc'> | undefined {
  return value === 'desc' ? 'desc' : undefined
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
    page: parseStrictPositiveIntParam(search.page),
    titleLanguage: parseTitleLanguageSearchParam(search.titleLanguage),
    query: parseStringSearchParam(search.query),
    department: parseStringSearchParam(search.department),
    year: parseStrictPositiveIntParam(search.year),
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
 * Whether the raw URL search already equals the canonical search. Raw values
 * are strings, so they are compared by their string form: `?page=2` matches the
 * canonical `page: 2`, while a stale, malformed, unknown, or redundant default
 * param does not match and is rewritten away.
 */
export function isCanonicalPublicationSearch(
  rawSearch: Record<string, unknown>,
  canonicalSearch: PublicationsSearch,
): boolean {
  const canonicalEntries = Object.entries(canonicalSearch).filter(
    ([, value]) => value !== undefined,
  )
  if (Object.keys(rawSearch).length !== canonicalEntries.length) return false
  return canonicalEntries.every(
    ([key, value]) =>
      rawSearch[key] !== undefined &&
      String(rawSearch[key]) === String(value),
  )
}

/** Builds the canonical URL search for a filter state, keeping the display-only title language. */
export function publicationSearchFromFilters(
  search: PublicationsSearch,
  filters: PublicationsFilterState,
): PublicationsSearch {
  return {
    titleLanguage: search.titleLanguage,
    ...publicationsFiltersToSearch(filters),
  }
}

/**
 * Applies one filter change on top of the latest search. Taking the previous
 * search as input (instead of a rendered filters snapshot) makes two rapid
 * changes compose instead of overwriting each other. Any filter change also
 * resets the page, because the result set changes.
 */
export function applyPublicationFilterChange<
  K extends keyof PublicationsFilterState,
>(
  search: PublicationsSearch,
  key: K,
  value: PublicationsFilterState[K],
): PublicationsSearch {
  return publicationSearchFromFilters(search, {
    ...publicationsFiltersFromSearch(search),
    [key]: value,
  })
}

/** Clears every filter, keeping the display-only title language. */
export function clearPublicationFilters(
  search: PublicationsSearch,
): PublicationsSearch {
  return publicationSearchFromFilters(search, defaultPublicationsFilters())
}

/** Moves to a page, omitting the default first page from the URL. */
export function withPublicationPage(
  search: PublicationsSearch,
  page: number,
): PublicationsSearch {
  return { ...search, page: page <= 1 ? undefined : page }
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
  loader: async ({ deps, location }) => {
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

    // NOTE: The URL is the single source of page state. When anything had to be
    // normalized (malformed/unknown raw params, stale department or year, a page
    // past the end), replace the URL with the canonical search so reload and
    // title toggles cannot reintroduce the stale value.
    const canonicalSearch: PublicationsSearch = {
      ...parsePublicationsSearch(location.search),
      ...normalizedSearch,
      page:
        initialPublications.page === 1 ? undefined : initialPublications.page,
    }
    if (!isCanonicalPublicationSearch(location.search, canonicalSearch)) {
      throw redirect({
        to: '/publications',
        search: canonicalSearch,
        replace: true,
      })
    }

    return { initialPublications, filterOptions }
  },
  component: PublicationsRouteComponent,
})

function PublicationsRouteComponent() {
  const { initialPublications, filterOptions } = Route.useLoaderData()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  // NOTE: The loader owns fetching now, so the loading indicator comes from the
  // router's navigation state for this route instead of a second request.
  const isLoading = Route.useMatch({
    select: (match) => match.isFetching !== false,
  })

  return (
    <PublicationsPage
      initialPublications={initialPublications}
      initialFilterOptions={filterOptions}
      titleLanguage={search.titleLanguage ?? 'original'}
      filters={publicationsFiltersFromSearch(
        normalizePublicationsSearch(search, filterOptions),
      )}
      isLoading={isLoading}
      onFilterChange={(key, value) => {
        void navigate({
          search: (previous) =>
            applyPublicationFilterChange(previous, key, value),
        })
      }}
      onClearFilters={() => {
        void navigate({
          search: (previous) => clearPublicationFilters(previous),
        })
      }}
      onPageChange={(page) => {
        void navigate({
          search: (previous) => withPublicationPage(previous, page),
        })
      }}
      onTitleLanguageChange={(titleLanguage) => {
        void navigate({
          search: (previous) => ({
            ...previous,
            titleLanguage:
              titleLanguage === 'original' ? undefined : titleLanguage,
          }),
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
  isLoading?: boolean
  onFilterChange?: <K extends keyof PublicationsFilterState>(
    key: K,
    value: PublicationsFilterState[K],
  ) => void
  onClearFilters?: () => void
  onPageChange?: (page: number) => void
  onTitleLanguageChange?: (titleLanguage: TitleLanguage) => void
}

export function PublicationsPage({
  initialPublications,
  initialFilterOptions,
  titleLanguage = 'original',
  filters,
  isLoading = false,
  onFilterChange,
  onClearFilters,
  onPageChange,
  onTitleLanguageChange,
}: PublicationsPageProps) {
  const {
    publications,
    filterOptions,
    searchInput,
    setSearchInput,
    filters: activeFilters,
    hasActiveFilters,
    handleFilterChange,
    handleSearchSubmit,
    handleClearFilters,
    handlePageChange,
  } = usePublicationsPage({
    initialPublications,
    initialFilterOptions,
    filters,
    onFilterChange,
    onClearFilters,
    onPageChange,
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
