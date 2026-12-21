import * as React from 'react'
import { showErrorToast } from '@/components/error-toast'
import {
  DEFAULT_FETCH_RUN_FILTERS,
  type FetchRunFilterState,
} from '@/components/history/fetch-run-filter-bar'
import { getErrorMessage } from '@/lib/error'
import { listFetchRunsFn } from '@/server/history'
import type { ListFetchRunsResult } from '@/server/history-core'

/**
 * Manages Fetch Run history state, filtering, pagination, and expansion.
 */
export function useFetchRunHistory(initialHistory: ListFetchRunsResult) {
  const [history, setHistory] =
    React.useState<ListFetchRunsResult>(initialHistory)
  const [searchInput, setSearchInput] = React.useState('')
  const [filters, setFilters] = React.useState<FetchRunFilterState>(
    DEFAULT_FETCH_RUN_FILTERS,
  )
  const [expandedRunIds, setExpandedRunIds] = React.useState<Set<number>>(
    () => new Set(),
  )
  const [isLoading, setIsLoading] = React.useState(false)
  const requestSeqRef = React.useRef(0)

  const hasActiveFilters =
    filters.query !== '' ||
    filters.feedId !== '' ||
    filters.status !== 'all' ||
    filters.from !== '' ||
    filters.to !== ''

  async function loadPage(nextFilters: FetchRunFilterState, page: number) {
    const requestId = ++requestSeqRef.current
    setIsLoading(true)

    try {
      const result = await listFetchRunsFn({
        data: {
          query: nextFilters.query || undefined,
          feedId: nextFilters.feedId ? Number(nextFilters.feedId) : undefined,
          status: nextFilters.status === 'all' ? undefined : nextFilters.status,
          from: nextFilters.from || undefined,
          to: nextFilters.to || undefined,
          page,
        },
      })
      if (requestId === requestSeqRef.current) {
        setHistory(result)
        setExpandedRunIds(new Set())
      }
    } catch (error) {
      if (requestId === requestSeqRef.current) {
        showErrorToast(
          getErrorMessage(error, 'Failed to load Fetch Runs.'),
          { id: 'history-load-error' },
        )
      }
    } finally {
      if (requestId === requestSeqRef.current) {
        setIsLoading(false)
      }
    }
  }

  function toggleExpandedRun(runId: number) {
    setExpandedRunIds((prev) => {
      const next = new Set(prev)
      if (next.has(runId)) {
        next.delete(runId)
      } else {
        next.add(runId)
      }
      return next
    })
  }

  function updateFilter<K extends keyof FetchRunFilterState>(
    key: K,
    value: FetchRunFilterState[K],
  ) {
    const nextFilters = { ...filters, [key]: value }
    setFilters(nextFilters)
    void loadPage(nextFilters, 1)
  }

  function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    updateFilter('query', searchInput.trim())
  }

  function handleClearFilters() {
    setSearchInput('')
    setFilters(DEFAULT_FETCH_RUN_FILTERS)
    void loadPage(DEFAULT_FETCH_RUN_FILTERS, 1)
  }

  return {
    history,
    searchInput,
    setSearchInput,
    filters,
    expandedRunIds,
    isLoading,
    hasActiveFilters,
    loadPage,
    toggleExpandedRun,
    updateFilter,
    handleSearchSubmit,
    handleClearFilters,
  }
}
