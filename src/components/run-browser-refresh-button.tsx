import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface RunBrowserRefreshButtonProps {
  canRefresh: boolean
  isLoadingRun: boolean
  onRefresh: () => void
}

/**
 * Refresh control shared by the run-browser sidebars, shown next to the
 * history/metadata toggle.
 */
export function RunBrowserRefreshButton({
  canRefresh,
  isLoadingRun,
  onRefresh,
}: RunBrowserRefreshButtonProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="h-8 w-8 text-muted-foreground hover:text-foreground"
      onClick={onRefresh}
      disabled={!canRefresh}
      aria-label="Refresh"
      title="Refresh run"
    >
      <RefreshCw className={cn('h-4 w-4', isLoadingRun && 'animate-spin')} />
    </Button>
  )
}
