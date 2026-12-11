import * as React from 'react'
import { createPortal } from 'react-dom'
import { createFileRoute } from '@tanstack/react-router'
import { RefreshCw, Sparkles } from 'lucide-react'
import { useToastStackContainer } from '@/components/app-shell'
import { BulkFetchProgressToast } from '@/components/bulk-fetch-progress-toast'
import { DashboardSummaryCards } from '@/components/dashboard/dashboard-summary-cards'
import { QuickFetchFeedsCard } from '@/components/dashboard/quick-fetch-feeds-card'
import { RecentFetchRunsCard } from '@/components/dashboard/recent-fetch-runs-card'
import { useSaranBatchOptional } from '@/components/saran-batch-provider'
import { Button } from '@/components/ui/button'
import { useFanoutFetch } from '@/hooks/use-fanout-fetch'
import { getErrorMessage } from '@/lib/error'
import { selectBulkProgressItems } from '@/lib/fanout-fetch'
import {
  getDashboardDataFn,
  type DashboardData,
  type DashboardFeedItem,
} from '@/server/dashboard'

export const Route = createFileRoute('/')({
  loader: async () => getDashboardDataFn(),
  component: DashboardRouteComponent,
})

function DashboardRouteComponent() {
  const initialData = Route.useLoaderData()
  return <DashboardPage initialData={initialData} />
}

interface DashboardPageProps {
  initialData: DashboardData
}

export function DashboardPage({ initialData }: DashboardPageProps) {
  const toastStackContainer = useToastStackContainer()
  const [data, setData] = React.useState<DashboardData>(initialData)
  const [refreshError, setRefreshError] = React.useState<string | null>(null)

  React.useEffect(() => {
    setData(initialData)
  }, [initialData])

  const {
    progressByFeedId,
    bulkFeedIds,
    isBulkFetching,
    fetchSingleFeed,
    fetchAllActiveFeeds,
    clearBulkProgress,
  } = useFanoutFetch()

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

  async function handleFetchAllActive() {
    const summary = await fetchAllActiveFeeds(data.feeds)
    if (summary) {
      await refreshDashboard()
    }
  }

  async function handleGenerateSaran() {
    if (!startBatchGeneration) return
    await startBatchGeneration()
    await refreshDashboard()
  }

  async function handleFetchSingle(feed: DashboardFeedItem) {
    await fetchSingleFeed(feed)
    await refreshDashboard()
  }

  const bulkProgressItems = React.useMemo(
    () => selectBulkProgressItems(bulkFeedIds, progressByFeedId),
    [bulkFeedIds, progressByFeedId],
  )

  const bulkFetchToast = (
    <BulkFetchProgressToast
      items={bulkProgressItems}
      isFetching={isBulkFetching}
      onDismiss={clearBulkProgress}
      className={toastStackContainer ? undefined : 'fixed bottom-4 right-4 z-40'}
    />
  )

  return (
    <div className="flex flex-col gap-6 lg:flex-1 lg:min-h-0">
      <div className="flex shrink-0 flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Overview of subscribed Feeds, collected Articles, and recent Fetch
            Runs.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="default"
            size="default"
            disabled={isBatchGeneratingSaran}
            onClick={() => void handleGenerateSaran()}
          >
            <Sparkles
              className={`h-4 w-4 ${isBatchGeneratingSaran ? 'animate-pulse' : ''}`}
            />
            {isBatchGeneratingSaran
              ? 'Generating Saran...'
              : 'Generate Saran'}
          </Button>
          <Button
            type="button"
            variant="default"
            size="default"
            disabled={isBulkFetching || data.metrics.feeds.active === 0}
            onClick={() => void handleFetchAllActive()}
          >
            <RefreshCw
              className={`h-4 w-4 ${isBulkFetching ? 'animate-spin' : ''}`}
            />
            {isBulkFetching
              ? 'Fetching Active Feeds...'
              : 'Fetch All Active Feeds'}
          </Button>
        </div>
      </div>

      {refreshError && (
        <p
          role="alert"
          className="shrink-0 border border-destructive/50 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {refreshError}
        </p>
      )}

      <DashboardSummaryCards
        metrics={data.metrics}
        recentFetchRuns={data.recentFetchRuns}
      />

      {toastStackContainer
        ? createPortal(bulkFetchToast, toastStackContainer)
        : bulkFetchToast}

      <div className="grid gap-6 lg:flex-1 lg:min-h-0 lg:grid-cols-2 lg:grid-rows-[minmax(0,1fr)]">
        <QuickFetchFeedsCard
          feeds={data.feeds}
          progressByFeedId={progressByFeedId}
          isBulkFetching={isBulkFetching}
          onFetchFeed={(feed) => void handleFetchSingle(feed)}
        />

        <RecentFetchRunsCard runs={data.recentFetchRuns} />
      </div>
    </div>
  )
}
