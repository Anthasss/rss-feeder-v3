// NOTE: Router
import { createFileRoute } from '@tanstack/react-router'

// NOTE: Components
import { BulkFetchProgressToast } from '@/components/bulk-fetch-progress-toast'
import { DashboardHeaderActions } from '@/components/dashboard/dashboard-header-actions'
import { DashboardSummaryCards } from '@/components/dashboard/dashboard-summary-cards'
import { QuickFetchFeedsCard } from '@/components/dashboard/quick-fetch-feeds-card'
import { RecentFetchRunsCard } from '@/components/dashboard/recent-fetch-runs-card'
import { PageHeader } from '@/components/page-header'

// NOTE: Hooks
import { useDashboard } from '@/hooks/use-dashboard'

// NOTE: Server functions & types
import { getDashboardDataFn, type DashboardData } from '@/server/dashboard'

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
  const {
    data,
    refreshError,
    progressByFeedId,
    isBulkFetching,
    isBatchGeneratingSaran,
    bulkProgressItems,
    hasFanoutProvider,
    clearBulkProgress,
    handleFetchAllActive,
    handleGenerateSaran,
    handleFetchSingle,
  } = useDashboard(initialData)

  return (
    <div className="flex flex-col gap-6 lg:flex-1 lg:min-h-0">
      {/* NOTE: Page header at the top */}
      <PageHeader
        title="Dashboard"
        description="Overview of subscribed Feeds, collected Articles, and recent Fetch Runs."
        className="shrink-0 flex-col gap-3 sm:flex-row sm:items-center"
        actionsClassName="gap-2"
      >
        <DashboardHeaderActions
          isGeneratingSaran={isBatchGeneratingSaran}
          isFetchingActiveFeeds={isBulkFetching}
          activeFeedsCount={data.metrics.feeds.active}
          onGenerateSaran={() => void handleGenerateSaran()}
          onFetchAllActive={() => void handleFetchAllActive()}
        />
      </PageHeader>

      {/* NOTE: Refresh error banner below the header */}
      {refreshError && (
        <p
          role="alert"
          className="shrink-0 border border-destructive/50 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {refreshError}
        </p>
      )}

      {/* NOTE: The 4 summary cards below the header */}
      <DashboardSummaryCards metrics={data.metrics} />

      {/* NOTE: Bulk fetch progress toast, fixed bottom-right when rendered outside FanoutFetchProvider (e.g. isolated unit tests) */}
      {!hasFanoutProvider && (
        <BulkFetchProgressToast
          items={bulkProgressItems}
          isFetching={isBulkFetching}
          onDismiss={clearBulkProgress}
          className="fixed bottom-4 right-4 z-40"
        />
      )}

      {/* NOTE: The 2 fetch related cards at the bottom */}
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
