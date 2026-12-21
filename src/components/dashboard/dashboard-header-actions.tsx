import { RefreshCw, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface DashboardHeaderActionsProps {
  isGeneratingSaran: boolean
  isFetchingActiveFeeds: boolean
  activeFeedsCount: number
  onGenerateSaran: () => void
  onFetchAllActive: () => void
}

/**
 * Renders the Dashboard page header actions for batch Saran generation and
 * fetching every active Feed.
 */
export function DashboardHeaderActions({
  isGeneratingSaran,
  isFetchingActiveFeeds,
  activeFeedsCount,
  onGenerateSaran,
  onFetchAllActive,
}: DashboardHeaderActionsProps) {
  return (
    <>
      <Button
        type="button"
        variant="default"
        size="default"
        disabled={isGeneratingSaran}
        onClick={onGenerateSaran}
      >
        <Sparkles
          className={`h-4 w-4 ${isGeneratingSaran ? 'animate-pulse' : ''}`}
        />
        {isGeneratingSaran ? 'Generating Saran...' : 'Generate Saran'}
      </Button>
      <Button
        type="button"
        variant="default"
        size="default"
        disabled={isFetchingActiveFeeds || activeFeedsCount === 0}
        onClick={onFetchAllActive}
      >
        <RefreshCw
          className={`h-4 w-4 ${isFetchingActiveFeeds ? 'animate-spin' : ''}`}
        />
        {isFetchingActiveFeeds
          ? 'Fetching Active Feeds...'
          : 'Fetch All Active Feeds'}
      </Button>
    </>
  )
}
