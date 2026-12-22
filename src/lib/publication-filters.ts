/**
 * Browser-safe shared vocabulary for the SINTA Publications page: the sort
 * keys, the filter state, its defaults, and the conversions between the filter
 * state and the URL search params. Route, hook, filter bar, and server
 * validator all derive from these definitions, so adding a filter touches one
 * place.
 */

export const PUBLICATION_SORT_KEYS = ['author', 'year', 'department'] as const
export type PublicationSortKey = (typeof PUBLICATION_SORT_KEYS)[number]
export type PublicationSortOrder = 'asc' | 'desc'

export const PUBLICATION_SORT_ORDERS = ['asc', 'desc'] as const

export const PUBLICATION_SORT_KEY_LABELS: Record<PublicationSortKey, string> =
  {
    author: 'Author',
    year: 'Year',
    department: 'Department',
  }

export const PUBLICATION_SORT_ORDER_LABELS: Record<
  PublicationSortOrder,
  string
> = {
  asc: 'Ascending',
  desc: 'Descending',
}

export function isPublicationSortKey(
  value: unknown,
): value is PublicationSortKey {
  return (
    typeof value === 'string' &&
    (PUBLICATION_SORT_KEYS as readonly string[]).includes(value)
  )
}

export function isPublicationSortOrder(
  value: unknown,
): value is PublicationSortOrder {
  return value === 'asc' || value === 'desc'
}

export interface PublicationsFilterState {
  query: string
  department: string | null
  year: number | null
  sortBy: PublicationSortKey
  sortOrder: PublicationSortOrder
}

/** The default Publications view; page 1 is implied and never stored. */
export const DEFAULT_PUBLICATIONS_FILTERS: PublicationsFilterState = {
  query: '',
  department: null,
  year: null,
  sortBy: 'author',
  sortOrder: 'asc',
}

export function defaultPublicationsFilters(): PublicationsFilterState {
  return { ...DEFAULT_PUBLICATIONS_FILTERS }
}

/** The URL-carried subset of the page state (page and title language aside). */
export interface PublicationsSearchState {
  query?: string
  department?: string
  year?: number
  sortBy?: PublicationSortKey
  sortOrder?: PublicationSortOrder
}

/** Expands the compact URL search params into the full filter state. */
export function publicationsFiltersFromSearch(
  search: PublicationsSearchState,
): PublicationsFilterState {
  return {
    query: search.query ?? DEFAULT_PUBLICATIONS_FILTERS.query,
    department: search.department ?? DEFAULT_PUBLICATIONS_FILTERS.department,
    year: search.year ?? DEFAULT_PUBLICATIONS_FILTERS.year,
    sortBy: search.sortBy ?? DEFAULT_PUBLICATIONS_FILTERS.sortBy,
    sortOrder: search.sortOrder ?? DEFAULT_PUBLICATIONS_FILTERS.sortOrder,
  }
}

/** Compacts the filter state into URL search params, omitting defaults. */
export function publicationsFiltersToSearch(
  filters: PublicationsFilterState,
): PublicationsSearchState {
  const search: PublicationsSearchState = {}
  const query = filters.query.trim()
  if (query !== DEFAULT_PUBLICATIONS_FILTERS.query) search.query = query
  if (filters.department !== DEFAULT_PUBLICATIONS_FILTERS.department) {
    search.department = filters.department ?? undefined
  }
  if (filters.year !== DEFAULT_PUBLICATIONS_FILTERS.year) {
    search.year = filters.year ?? undefined
  }
  if (filters.sortBy !== DEFAULT_PUBLICATIONS_FILTERS.sortBy) {
    search.sortBy = filters.sortBy
  }
  if (filters.sortOrder !== DEFAULT_PUBLICATIONS_FILTERS.sortOrder) {
    search.sortOrder = filters.sortOrder
  }
  return search
}

/** Whether the filters differ from the default view. */
export function hasActivePublicationsFilters(
  filters: PublicationsFilterState,
): boolean {
  return (
    filters.query !== DEFAULT_PUBLICATIONS_FILTERS.query ||
    filters.department !== DEFAULT_PUBLICATIONS_FILTERS.department ||
    filters.year !== DEFAULT_PUBLICATIONS_FILTERS.year ||
    filters.sortBy !== DEFAULT_PUBLICATIONS_FILTERS.sortBy ||
    filters.sortOrder !== DEFAULT_PUBLICATIONS_FILTERS.sortOrder
  )
}
