import * as React from 'react'
import { Maximize2, Minimize2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { SaranBatchProgress } from '@/lib/fanout-saran'

export interface SaranBatchProgressBannerProps {
  progress: SaranBatchProgress
  isRunning: boolean
  loadError: string | null
  onDismiss: () => void
  isMinimized?: boolean
  onToggleMinimize?: () => void
  className?: string
}

/**
 * Displays live progress, outcome counts, and errors for batch Saran generation.
 */
export function SaranBatchProgressBanner({
  progress,
  isRunning,
  loadError,
  onDismiss,
  isMinimized: controlledMinimized,
  onToggleMinimize,
  className,
}: SaranBatchProgressBannerProps) {
  const [localMinimized, setLocalMinimized] = React.useState(false)
  const isMinimized = controlledMinimized ?? localMinimized

  if (progress.status === 'idle' && !loadError) {
    return null
  }

  function handleToggleMinimize() {
    if (onToggleMinimize) {
      onToggleMinimize()
    } else {
      setLocalMinimized((prev) => !prev)
    }
  }

  if (isMinimized) {
    return (
      <section
        aria-label="Saran batch progress"
        className={cn(
          'flex items-center gap-2 border border-border bg-secondary/30 px-3 py-1.5 text-xs',
          className,
        )}
      >
        <span className="font-mono font-medium text-foreground">
          {`Saran: ${progress.processed} / ${progress.total}`}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleToggleMinimize}
          aria-label="Expand"
          title="Expand"
          className="h-6 px-1.5"
        >
          <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </section>
    )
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
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleToggleMinimize}
            aria-label="Minimize"
            title="Minimize"
            className="h-7 px-2"
          >
            <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
          {!isRunning && (
            <Button type="button" variant="ghost" size="sm" onClick={onDismiss}>
              Dismiss
            </Button>
          )}
        </div>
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
