import * as React from 'react'
import { showErrorToast } from '@/components/error-toast'
import {
  defaultPublicationsFilters,
  type PublicationsFilterState,
} from '@/components/publications/publications-filter-bar'
import { getErrorMessage } from '@/lib/error'
import { SINTA_PUBLICATIONS_PAGE_SIZE } from '@/lib/page-sizes'
import { listAllSintaPublicationsFn } from '@/server/sinta-authors'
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
  onPageChange?: (page: number) => void
  /** Called after a filter change loads successfully, so the URL can update. */
  onFilterChange?: (filters: PublicationsFilterState) => void
}

function toListInput(filters: PublicationsFilterState, page: number) {
  return {
    query: filters.query || undefined,
    department: filters.department ?? undefined,
    year: filters.year ?? undefined,
    sortBy: filters.sortBy,
    sortOrder: filters.sortOrder,
    page,
    pageSize: SINTA_PUBLICATIONS_PAGE_SIZE,
  }
}

/**
 * Manages the SINTA Publications list, filters, and server-side pagination.
 * Filter and page changes are mirrored into the URL through the callbacks so
 * the view can be bookmarked and restored.
 */
export function usePublicationsPage(options: UsePublicationsPageOptions = {}) {
  const {
    initialPublications,
    initialFilterOptions,
    filters = defaultPublicationsFilters(),
    onPageChange,
    onFilterChange,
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
  const [isLoading, setIsLoading] = React.useState(false)
  const requestSeqRef = React.useRef(0)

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

  async function loadPublications(
    nextFilters: PublicationsFilterState,
    page: number,
  ): Promise<boolean> {
    const requestId = ++requestSeqRef.current
    setIsLoading(true)

    try {
      const data = await listAllSintaPublicationsFn({
        data: toListInput(nextFilters, page),
      })
      if (requestId === requestSeqRef.current) {
        setPublications(data)
        return true
      }
    } catch (error) {
      if (requestId === requestSeqRef.current) {
        showErrorToast(
          getErrorMessage(error, 'Failed to load SINTA publications.'),
          { id: 'publications-load-error' },
        )
      }
    } finally {
      if (requestId === requestSeqRef.current) {
        setIsLoading(false)
      }
    }
    return false
  }

  async function applyFilters(nextFilters: PublicationsFilterState) {
    const loaded = await loadPublications(nextFilters, 1)
    if (loaded) {
      onFilterChange?.(nextFilters)
    }
  }

  function handleFilterChange<K extends keyof PublicationsFilterState>(
    key: K,
    value: PublicationsFilterState[K],
  ) {
    void applyFilters({ ...filters, [key]: value })
  }

  function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void applyFilters({ ...filters, query: searchInput.trim() })
  }

  function handleClearFilters() {
    setSearchInput('')
    void applyFilters(defaultPublicationsFilters())
  }

  async function handlePageChange(page: number) {
    if (page === publications.page) return
    const loaded = await loadPublications(filters, page)
    if (loaded) {
      onPageChange?.(page)
    }
  }

  const hasActiveFilters =
    filters.query !== '' ||
    filters.department !== null ||
    filters.year !== null ||
    filters.sortBy !== 'author' ||
    filters.sortOrder !== 'asc'

  return {
    publications,
    filterOptions,
    searchInput,
    setSearchInput,
    filters,
    isLoading,
    hasActiveFilters,
    handleFilterChange,
    handleSearchSubmit,
    handleClearFilters,
    handlePageChange,
  }
}
