import * as React from 'react'
import {
  defaultPublicationsFilters,
  hasActivePublicationsFilters,
  type PublicationsFilterState,
} from '@/lib/publication-filters'
import { SINTA_PUBLICATIONS_PAGE_SIZE } from '@/lib/page-sizes'
import type {
  ListAllSintaPublicationsResult,
  SintaPublicationFilterOptions,
} from '@/server/sinta-authors-core'

export const EMPTY_PUBLICATIONS: ListAllSintaPublicationsResult = {
  items: [],
  totalCount: 0,
  page: 1,
  pageSize: SINTA_PUBLICATIONS_PAGE_SIZE,
  totalPages: 0,
}

const EMPTY_FILTER_OPTIONS: SintaPublicationFilterOptions = {
  departments: [],
  years: [],
}

export interface UsePublicationsPageOptions {
  initialPublications?: ListAllSintaPublicationsResult
  initialFilterOptions?: SintaPublicationFilterOptions
  /** Current filters; the URL is the source of truth in the route. */
  filters?: PublicationsFilterState
  /** Mirrors one filter change into the URL; the route loader does the fetch. */
  onFilterChange?: <K extends keyof PublicationsFilterState>(
    key: K,
    value: PublicationsFilterState[K],
  ) => void
  onClearFilters?: () => void
  onPageChange?: (page: number) => void
}

/**
 * Manages the SINTA Publications view state: the loaded page, the filter
 * options, the search box, and the handlers that mirror user changes into the
 * URL. Fetching belongs to the route loader, which is keyed on the URL, so a
 * change is applied exactly once no matter how fast changes arrive.
 */
export function usePublicationsPage(options: UsePublicationsPageOptions = {}) {
  const {
    initialPublications,
    initialFilterOptions,
    filters = defaultPublicationsFilters(),
    onFilterChange,
    onClearFilters,
    onPageChange,
  } = options

  const [publications, setPublications] =
    React.useState<ListAllSintaPublicationsResult>(
      initialPublications ?? EMPTY_PUBLICATIONS,
    )
  const [filterOptions, setFilterOptions] =
    React.useState<SintaPublicationFilterOptions>(
      initialFilterOptions ?? EMPTY_FILTER_OPTIONS,
    )
  const [searchInput, setSearchInput] = React.useState(filters.query)

  // Adopt loader data when the route reloads the page (URL change, refresh).
  React.useEffect(() => {
    if (initialPublications) {
      setPublications(initialPublications)
    }
  }, [initialPublications])

  React.useEffect(() => {
    if (initialFilterOptions) {
      setFilterOptions(initialFilterOptions)
    }
  }, [initialFilterOptions])

  // Keep the search box in sync when the URL changes (back/forward, clear).
  React.useEffect(() => {
    setSearchInput(filters.query)
  }, [filters.query])

  function handleFilterChange<K extends keyof PublicationsFilterState>(
    key: K,
    value: PublicationsFilterState[K],
  ) {
    onFilterChange?.(key, value)
  }

  function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onFilterChange?.('query', searchInput.trim())
  }

  function handleClearFilters() {
    setSearchInput('')
    onClearFilters?.()
  }

  function handlePageChange(page: number) {
    if (page === publications.page) return
    onPageChange?.(page)
  }

  const hasActiveFilters = hasActivePublicationsFilters(filters)

  return {
    publications,
    filterOptions,
    searchInput,
    setSearchInput,
    filters,
    hasActiveFilters,
    handleFilterChange,
    handleSearchSubmit,
    handleClearFilters,
    handlePageChange,
  }
}
