import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { SaranBatchProgress } from '@/lib/fanout-saran'

export interface SaranBatchProgressBannerProps {
  progress: SaranBatchProgress
  isRunning: boolean
  loadError: string | null
  onStop?: () => void
  onDismiss: () => void
  className?: string
}

/**
 * Displays live progress, outcome counts, and errors for batch Saran generation.
 */
export function SaranBatchProgressBanner({
  progress,
  isRunning,
  loadError,
  onStop,
  onDismiss,
  className,
}: SaranBatchProgressBannerProps) {
  if (progress.status === 'idle' && !loadError) {
    return null
  }

  return (
    <section
      aria-label="Saran batch progress"
      className={cn(
        'space-y-2 border border-border bg-secondary/30 p-3 text-xs',
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3 font-mono">
          <span className="font-medium text-foreground">
            {progress.total === 0 && progress.status === 'completed'
              ? 'No pending Articles to process.'
              : progress.status === 'stopped'
                ? `Saran Batch stopped: ${progress.processed} / ${progress.total} processed`
                : `Saran Batch: ${progress.processed} / ${progress.total} processed`}
          </span>
          {progress.total > 0 && (
            <>
              <span className="text-foreground">
                {progress.completedCount} completed
              </span>
              <span className="text-muted-foreground">
                {progress.noProblemCount} no_problem
              </span>
              <span
                className={
                  progress.errorCount > 0
                    ? 'text-destructive'
                    : 'text-muted-foreground'
                }
              >
                {progress.errorCount} error
              </span>
            </>
          )}
        </div>
        {isRunning && onStop && (
          <Button type="button" variant="outline" size="sm" onClick={onStop}>
            Stop
          </Button>
        )}
        {!isRunning && (
          <Button type="button" variant="ghost" size="sm" onClick={onDismiss}>
            Dismiss
          </Button>
        )}
      </div>
      {progress.rateLimitMessage && (
        <p
          role="alert"
          className="border border-destructive/50 bg-destructive/10 px-3 py-2 text-destructive"
        >
          {progress.rateLimitMessage}
        </p>
      )}
      {loadError && (
        <p
          role="alert"
          className="border border-destructive/50 bg-destructive/10 px-3 py-2 text-destructive"
        >
          {loadError}
        </p>
      )}
    </section>
  )
}
