// NOTE: Router
import { createFileRoute } from '@tanstack/react-router'

// NOTE: Components
import { BulkFetchProgressToast } from '@/components/bulk-fetch-progress-toast'
import { DashboardSummaryCards } from '@/components/dashboard/dashboard-summary-cards'
import { QuickFetchFeedsCard } from '@/components/dashboard/quick-fetch-feeds-card'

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
      {/* NOTE: The 4 summary cards with their batch actions */}
      <DashboardSummaryCards
        metrics={data.metrics}
        activeFeedsCount={data.metrics.feeds.active}
        isFetchingActiveFeeds={isBulkFetching}
        isGeneratingSaran={isBatchGeneratingSaran}
        onFetchAllActive={() => void handleFetchAllActive()}
        onGenerateSaran={() => void handleGenerateSaran()}
      />

      {/* NOTE: Bulk fetch progress toast, fixed bottom-right when rendered outside FanoutFetchProvider (e.g. isolated unit tests) */}
      {!hasFanoutProvider && (
        <BulkFetchProgressToast
          items={bulkProgressItems}
          isFetching={isBulkFetching}
          onDismiss={clearBulkProgress}
          className="fixed bottom-4 right-4 z-40"
        />
      )}

      {/* NOTE: The single full-width fetch related card at the bottom */}
      <QuickFetchFeedsCard
        feeds={data.feeds}
        progressByFeedId={progressByFeedId}
        isBulkFetching={isBulkFetching}
        onFetchFeed={(feed) => void handleFetchSingle(feed)}
        recentFetchRuns={data.recentFetchRuns}
      />
    </div>
  )
}
