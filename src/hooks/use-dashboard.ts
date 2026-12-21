import * as React from 'react'
import { useFanoutFetchOptional } from '@/components/fanout-fetch-provider'
import { useSaranBatchOptional } from '@/components/saran-batch-provider'
import { useFanoutFetch } from '@/hooks/use-fanout-fetch'
import { getErrorMessage } from '@/lib/error'
import { selectBulkProgressItems } from '@/lib/fanout-fetch'
import {
  getDashboardDataFn,
  type DashboardData,
  type DashboardFeedItem,
} from '@/server/dashboard'

/**
 * Manages Dashboard state, refresh error handling, and Feed/Saran actions.
 */
export function useDashboard(initialData: DashboardData) {
  const [data, setData] = React.useState<DashboardData>(initialData)
  const [refreshError, setRefreshError] = React.useState<string | null>(null)

  React.useEffect(() => {
    setData(initialData)
  }, [initialData])

  const fanoutContext = useFanoutFetchOptional()
  const localFanout = useFanoutFetch()
  const {
    progressByFeedId,
    bulkFeedIds,
    isBulkFetching,
    fetchSingleFeed,
    fetchAllActiveFeeds,
    clearBulkProgress,
  } = fanoutContext ?? localFanout

  const saranBatch = useSaranBatchOptional()
  const isBatchGeneratingSaran = saranBatch?.isRunning ?? false
  const startBatchGeneration = saranBatch?.startBatchGeneration

  const refreshDashboard = React.useCallback(async () => {
    try {
      setRefreshError(null)
      const latest = await getDashboardDataFn()
      setData(latest)
    } catch (error) {
      setRefreshError(
        getErrorMessage(error, 'Unable to refresh Dashboard metrics.'),
      )
    }
  }, [])

  const handleFetchAllActive = React.useCallback(async () => {
    const summary = await fetchAllActiveFeeds(data.feeds)
    if (summary) {
      await refreshDashboard()
    }
  }, [data.feeds, fetchAllActiveFeeds, refreshDashboard])

  const handleGenerateSaran = React.useCallback(async () => {
    if (!startBatchGeneration) return
    await startBatchGeneration()
    await refreshDashboard()
  }, [refreshDashboard, startBatchGeneration])

  const handleFetchSingle = React.useCallback(
    async (feed: DashboardFeedItem) => {
      await fetchSingleFeed(feed)
      await refreshDashboard()
    },
    [fetchSingleFeed, refreshDashboard],
  )

  const localBulkProgressItems = React.useMemo(
    () => selectBulkProgressItems(bulkFeedIds, progressByFeedId),
    [bulkFeedIds, progressByFeedId],
  )

  const bulkProgressItems =
    fanoutContext?.bulkProgressItems ?? localBulkProgressItems

  return {
    data,
    refreshError,
    progressByFeedId,
    isBulkFetching,
    isBatchGeneratingSaran,
    bulkProgressItems,
    hasFanoutProvider: fanoutContext !== null,
    clearBulkProgress,
    handleFetchAllActive,
    handleGenerateSaran,
    handleFetchSingle,
  }
}
