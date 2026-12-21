import * as React from 'react'
import { showErrorToast } from '@/components/error-toast'
import { getErrorMessage } from '@/lib/error'

interface RunSummary {
  id: number
}

interface RunPage {
  items: RunSummary[]
  page: number
  totalPages: number
}

interface UseRunBrowserOptions<TRun extends RunSummary, TRuns extends RunPage> {
  initialRuns: TRuns
  initialRun: TRun | null
  requestedRunId?: number
  runId?: number
  invalidRun?: string
  onSelectRun?: (runId: number) => void
  fetchRun: (runId: number) => Promise<TRun | null>
  listRuns: (page: number) => Promise<TRuns>
  loadRunError: string
  loadMoreError: string
}

/**
 * Manages a sidebar-browsable list of analysis runs: selection, detail
 * fetching, pagination, URL sync, and load errors.
 */
export function useRunBrowser<TRun extends RunSummary, TRuns extends RunPage>({
  initialRuns,
  initialRun,
  requestedRunId,
  runId,
  invalidRun,
  onSelectRun,
  fetchRun,
  listRuns,
  loadRunError,
  loadMoreError,
}: UseRunBrowserOptions<TRun, TRuns>) {
  const [runs, setRuns] = React.useState<TRuns>(initialRuns)
  const [selectedRunId, setSelectedRunId] = React.useState<number | undefined>(
    runId ?? initialRun?.id,
  )
  const [selectedRun, setSelectedRun] = React.useState<TRun | null>(initialRun)
  const [isLoadingRun, setIsLoadingRun] = React.useState(false)
  const [isLoadingMore, setIsLoadingMore] = React.useState(false)
  const [notFoundRunId, setNotFoundRunId] = React.useState<number | null>(
    requestedRunId !== undefined && initialRun === null ? requestedRunId : null,
  )
  const [isShowingHistory, setIsShowingHistory] = React.useState(false)
  const requestSeqRef = React.useRef(0)
  const resolvedRunIdRef = React.useRef<number | undefined>(
    requestedRunId ?? initialRun?.id,
  )
  const onSelectRunRef = React.useRef(onSelectRun)
  onSelectRunRef.current = onSelectRun
  const fetchRunRef = React.useRef(fetchRun)
  fetchRunRef.current = fetchRun
  const listRunsRef = React.useRef(listRuns)
  listRunsRef.current = listRuns

  React.useEffect(() => {
    if (runId !== undefined) {
      setSelectedRunId((current) => (current === runId ? current : runId))
    }
  }, [runId])

  React.useEffect(() => {
    if (
      runId === undefined &&
      invalidRun === undefined &&
      selectedRunId === undefined &&
      runs.items.length > 0
    ) {
      const newestId = runs.items[0].id
      setSelectedRunId(newestId)
      onSelectRunRef.current?.(newestId)
    }
  }, [runId, invalidRun, selectedRunId, runs])

  const fetchRunById = React.useCallback(
    (runIdToFetch: number) => {
      const requestId = ++requestSeqRef.current
      setIsLoadingRun(true)
      setNotFoundRunId(null)

      return fetchRunRef
        .current(runIdToFetch)
        .then((run) => {
          if (requestId === requestSeqRef.current) {
            resolvedRunIdRef.current = runIdToFetch
            setSelectedRun(run)
            setNotFoundRunId(run ? null : runIdToFetch)
          }
        })
        .catch((error: unknown) => {
          if (requestId === requestSeqRef.current) {
            showErrorToast(getErrorMessage(error, loadRunError), {
              id: 'run-browser-error',
            })
          }
        })
        .finally(() => {
          if (requestId === requestSeqRef.current) {
            setIsLoadingRun(false)
          }
        })
    },
    [loadRunError],
  )

  React.useEffect(() => {
    if (
      selectedRunId === undefined ||
      selectedRunId === resolvedRunIdRef.current
    ) {
      return
    }
    void fetchRunById(selectedRunId)
  }, [selectedRunId, fetchRunById])

  function handleSelectRun(id: number) {
    setSelectedRunId(id)
    setIsShowingHistory(false) // Auto-close history when a run is selected
    onSelectRunRef.current?.(id)
  }

  function handleRefresh() {
    if (selectedRunId === undefined || isLoadingRun) {
      return
    }
    void fetchRunById(selectedRunId)
  }

  async function handleLoadMore() {
    if (isLoadingMore || runs.page >= runs.totalPages) {
      return
    }

    setIsLoadingMore(true)

    try {
      const nextPage = await listRunsRef.current(runs.page + 1)
      setRuns((current) => {
        const seenIds = new Set(current.items.map((run) => run.id))
        const appended = nextPage.items.filter((run) => !seenIds.has(run.id))
        return { ...nextPage, items: [...current.items, ...appended] }
      })
    } catch (error) {
      showErrorToast(getErrorMessage(error, loadMoreError), {
        id: 'run-browser-error',
      })
    } finally {
      setIsLoadingMore(false)
    }
  }

  return {
    runs,
    selectedRunId,
    selectedRun,
    isLoadingRun,
    isLoadingMore,
    notFoundRunId,
    isShowingHistory,
    setIsShowingHistory,
    hasMore: runs.page < runs.totalPages,
    canRefresh: selectedRunId !== undefined && !isLoadingRun,
    handleSelectRun,
    handleRefresh,
    handleLoadMore,
  }
}
