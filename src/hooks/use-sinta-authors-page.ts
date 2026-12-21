import * as React from 'react'
import { showErrorToast } from '@/components/error-toast'
import {
  defaultSintaAuthorsFilters,
  type SintaAuthorsFilterState,
} from '@/components/sinta-authors/sinta-authors-filter-bar'
import type { SintaAuthorRow } from '@/components/sinta-authors/sinta-authors-table'
import { getErrorMessage } from '@/lib/error'
import { FETCH_RUNS_PAGE_SIZE } from '@/lib/page-sizes'
import {
  listSintaAuthorsFn,
  listSintaPublicationsFn,
} from '@/server/sinta-authors'
import type {
  ListSintaAuthorsResult,
  SintaPublication,
} from '@/server/sinta-authors-core'

const EMPTY_AUTHORS: ListSintaAuthorsResult = {
  items: [],
  totalCount: 0,
  page: 1,
  pageSize: FETCH_RUNS_PAGE_SIZE,
  totalPages: 0,
}

/**
 * Manages the SINTA Authors list, filters, import dialogs, and the selected
 * author's publications sheet.
 */
export function useSintaAuthorsPage(initialAuthors?: ListSintaAuthorsResult) {
  const [authors, setAuthors] = React.useState<ListSintaAuthorsResult>(
    initialAuthors ?? EMPTY_AUTHORS,
  )
  const [searchInput, setSearchInput] = React.useState('')
  const [filters, setFilters] = React.useState<SintaAuthorsFilterState>(
    defaultSintaAuthorsFilters(),
  )
  const [isLoading, setIsLoading] = React.useState(false)
  const [isImportDialogOpen, setIsImportDialogOpen] = React.useState(false)
  const [isImportPublicationsDialogOpen, setIsImportPublicationsDialogOpen] =
    React.useState(false)
  const [selectedAuthor, setSelectedAuthor] = React.useState<SintaAuthorRow | null>(
    null,
  )
  const [selectedAuthorPublications, setSelectedAuthorPublications] =
    React.useState<SintaPublication[]>([])
  const [isPublicationsSheetOpen, setIsPublicationsSheetOpen] =
    React.useState(false)
  const [isPublicationsLoading, setIsPublicationsLoading] =
    React.useState(false)
  const requestSeqRef = React.useRef(0)

  const hasActiveFilters =
    filters.query !== '' ||
    filters.department !== null ||
    filters.sortBy !== 'name' ||
    filters.sortOrder !== 'asc'

  // Get unique departments from current authors for filter dropdown
  const departments = React.useMemo(() => {
    const depts = new Set<string>()
    authors.items.forEach((author) => depts.add(author.department))
    return Array.from(depts).sort()
  }, [authors.items])

  async function loadAuthors(
    nextFilters: SintaAuthorsFilterState,
    page: number,
  ) {
    const requestId = ++requestSeqRef.current
    setIsLoading(true)

    try {
      const data = await listSintaAuthorsFn({
        data: {
          query: nextFilters.query || undefined,
          department: nextFilters.department || undefined,
          sortBy: nextFilters.sortBy,
          sortOrder: nextFilters.sortOrder,
          page,
          pageSize: FETCH_RUNS_PAGE_SIZE,
        },
      })
      if (requestId === requestSeqRef.current) {
        setAuthors(data)
      }
    } catch (error) {
      if (requestId === requestSeqRef.current) {
        showErrorToast(
          getErrorMessage(error, 'Failed to load SINTA authors.'),
          { id: 'sinta-authors-load-error' },
        )
      }
    } finally {
      if (requestId === requestSeqRef.current) {
        setIsLoading(false)
      }
    }
  }

  async function handleAuthorRowClick(author: SintaAuthorRow) {
    setSelectedAuthor(author)
    setIsPublicationsSheetOpen(true)
    setIsPublicationsLoading(true)

    try {
      const data = await listSintaPublicationsFn({
        data: { authorId: author.id, page: 1, pageSize: 100 },
      })
      setSelectedAuthorPublications(data.items)
    } catch (error) {
      setSelectedAuthorPublications([])
      console.error('Failed to load publications:', error)
    } finally {
      setIsPublicationsLoading(false)
    }
  }

  function updateFilter<K extends keyof SintaAuthorsFilterState>(
    key: K,
    value: SintaAuthorsFilterState[K],
  ) {
    const nextFilters = { ...filters, [key]: value }
    setFilters(nextFilters)
    void loadAuthors(nextFilters, 1)
  }

  function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    updateFilter('query', searchInput.trim())
  }

  function handleClearFilters() {
    setSearchInput('')
    setFilters(defaultSintaAuthorsFilters())
    void loadAuthors(defaultSintaAuthorsFilters(), 1)
  }

  function handlePageChange(page: number) {
    void loadAuthors(filters, page)
  }

  function handleImported(_result: {
    importedCount: number
    importId: number
  }) {
    // Refresh authors after import
    void loadAuthors(filters, 1)
    setIsImportDialogOpen(false)
  }

  async function handlePublicationsImported(_result: {
    importedCount: number
    importId: number
    skippedCount: number
  }) {
    // Refresh publications if an author is selected
    if (selectedAuthor) {
      try {
        const data = await listSintaPublicationsFn({
          data: { authorId: selectedAuthor.id, page: 1, pageSize: 100 },
        })
        setSelectedAuthorPublications(data.items)
      } catch (error) {
        console.error('Failed to reload publications:', error)
      }
    }
    setIsImportPublicationsDialogOpen(false)
  }

  return {
    authors,
    searchInput,
    setSearchInput,
    filters,
    isLoading,
    departments,
    hasActiveFilters,
    isImportDialogOpen,
    setIsImportDialogOpen,
    isImportPublicationsDialogOpen,
    setIsImportPublicationsDialogOpen,
    selectedAuthor,
    selectedAuthorPublications,
    isPublicationsSheetOpen,
    setIsPublicationsSheetOpen,
    isPublicationsLoading,
    updateFilter,
    handleSearchSubmit,
    handleClearFilters,
    handlePageChange,
    handleAuthorRowClick,
    handleImported,
    handlePublicationsImported,
  }
}
