import * as React from 'react'
import { showErrorToast } from '@/components/error-toast'
import { showDeleteSaranResultToast } from '@/components/saran/delete-saran-result-toast'
import {
  buildSaranFilterParams,
  DEFAULT_SARAN_FILTERS,
  type SaranFilterState,
} from '@/components/saran/saran-filters'
import { getErrorMessage } from '@/lib/error'
import { listSaranFn } from '@/server/saran'
import type {
  ListSaranInput,
  ListSaranResult,
  ManualSaranRecord,
  SaranDeleteResult,
  SaranScope,
} from '@/server/saran-core'

/**
 * Manages the Saran page list state, filters, row selection, scope switching,
 * and the delete flow.
 */
export function useSaranPage(
  initialSaran: ListSaranResult,
  scope: SaranScope,
  onScopeChange?: (scope: SaranScope) => void,
) {
  const [saranData, setSaranData] =
    React.useState<ListSaranResult>(initialSaran)
  const [searchInput, setSearchInput] = React.useState('')
  const [filters, setFilters] = React.useState<SaranFilterState>(
    DEFAULT_SARAN_FILTERS,
  )
  const [isLoading, setIsLoading] = React.useState(false)
  const [deletingSaranItems, setDeletingSaranItems] = React.useState<
    ManualSaranRecord[]
  >([])
  const [isRefreshingAfterDelete, setIsRefreshingAfterDelete] =
    React.useState(false)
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
      showErrorToast('From date must be on or before To date.', {
        id: 'saran-load-error',
      })
      return null
    }

    const requestId = ++requestSeqRef.current
    // Selection is page-scoped: any list reload invalidates it.
    setSelectedIds(new Set())
    setIsLoading(true)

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
        showErrorToast(getErrorMessage(error, 'Failed to load Saran.'), {
          id: 'saran-load-error',
        })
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
    showDeleteSaranResultToast(result)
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

  return {
    saranData,
    searchInput,
    setSearchInput,
    filters,
    isLoading,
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
  }
}
