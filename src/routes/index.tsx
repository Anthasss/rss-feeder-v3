import { createPortal } from 'react-dom'
import { createFileRoute } from '@tanstack/react-router'
import { RefreshCw, Sparkles } from 'lucide-react'
import { useToastStackContainer } from '@/components/app-shell'
import { BulkFetchProgressToast } from '@/components/bulk-fetch-progress-toast'
import { DashboardSummaryCards } from '@/components/dashboard/dashboard-summary-cards'
import { QuickFetchFeedsCard } from '@/components/dashboard/quick-fetch-feeds-card'
import { RecentFetchRunsCard } from '@/components/dashboard/recent-fetch-runs-card'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { useDashboard } from '@/hooks/use-dashboard'
import { getDashboardDataFn, type DashboardData } from '@/server/dashboard'

export const Route = createFileRoute('/')({
  loader: async () => getDashboardDataFn(),
  component: DashboardRouteComponent,
})

// NOTE: Thin Wrapper for testing purposes
function DashboardRouteComponent() {
  const initialData = Route.useLoaderData()
  return <DashboardPage initialData={initialData} />
}

interface DashboardPageProps {
  initialData: DashboardData
}

export function DashboardPage({ initialData }: DashboardPageProps) {
  const toastStackContainer = useToastStackContainer()
  const {
    data,
    refreshError,
    progressByFeedId,
    isBulkFetching,
    isBatchGeneratingSaran,
    bulkProgressItems,
    clearBulkProgress,
    handleFetchAllActive,
    handleGenerateSaran,
    handleFetchSingle,
  } = useDashboard(initialData)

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
      <PageHeader
        title="Dashboard"
        description="Overview of subscribed Feeds, collected Articles, and recent Fetch Runs."
        className="shrink-0 flex-col gap-3 sm:flex-row sm:items-center"
        actionsClassName="gap-2"
      >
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
          {isBatchGeneratingSaran ? 'Generating Saran...' : 'Generate Saran'}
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
      </PageHeader>

      {/* NOTE: Refresh error banner  */}
      {refreshError && (
        <p
          role="alert"
          className="shrink-0 border border-destructive/50 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {refreshError}
        </p>
      )}

      {/* NOTE: The 4 cards */}
      <DashboardSummaryCards metrics={data.metrics} />

      {/* NOTE: Bulk Fetch Toast */}
      {toastStackContainer
        ? createPortal(bulkFetchToast, toastStackContainer)
        : bulkFetchToast
      }

      {/* NOTE: The 2 fetch related list at the bottom */}
      <div className="grid gap-6 lg:flex-1 lg:min-h-0 lg:grid-cols-2 lg:grid-rows-[minmax(0,1fr)]">
        <QuickFetchFeedsCard
          feeds={data.feeds}
          progressByFeedId={progressByFeedId}
          isBulkFetching={isBulkFetching}
          onFetchFeed={(feed) => void handleFetchSingle(feed)}
          recentFetchRuns={data.recentFetchRuns}
        />

        <RecentFetchRunsCard runs={data.recentFetchRuns} />
      </div>
    </div>
  )
}
