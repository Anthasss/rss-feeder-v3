import * as React from 'react'
import { Maximize2, Minimize2, Square, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { SaranBatchProgress } from '@/lib/fanout-saran'

export interface SaranBatchProgressBannerProps {
  progress: SaranBatchProgress
  isRunning: boolean
  loadError: string | null
  onStop?: () => void
  onDismiss: () => void
  isMinimized?: boolean
  onToggleMinimize?: () => void
  className?: string
}

function IconActionPopover({
  label,
  description,
  onClick,
  variant = 'ghost',
  children,
}: {
  label: string
  description: string
  onClick: () => void
  variant?: 'ghost' | 'outline'
  children: React.ReactNode
}) {
  const tooltipId = React.useId()

  return (
    <div className="group relative inline-flex">
      <Button
        type="button"
        variant={variant}
        size="sm"
        onClick={onClick}
        aria-label={label}
        aria-describedby={tooltipId}
        className="h-7 w-7 p-0"
      >
        {children}
      </Button>
      <div
        id={tooltipId}
        role="tooltip"
        className="pointer-events-none absolute right-0 bottom-full z-50 mb-1.5 whitespace-nowrap rounded-none border border-border bg-popover px-2 py-1 text-[11px] font-medium text-popover-foreground opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
      >
        {description}
      </div>
    </div>
  )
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
  isMinimized: controlledMinimized,
  onToggleMinimize,
  className,
}: SaranBatchProgressBannerProps) {
  const [localMinimized, setLocalMinimized] = React.useState(false)
  const isMinimized = controlledMinimized ?? localMinimized

  if (progress.status === 'idle' && !loadError) {
    return null
  }

  const processed =
    progress.completedCount + progress.noProblemCount + progress.errorCount
  const remaining = Math.max(0, progress.total - processed)

  const segments = [
    {
      key: 'completed',
      label: 'completed',
      count: progress.completedCount,
      swatchClass: 'bg-green-600 dark:bg-green-500',
      textClass: 'text-foreground',
    },
    {
      key: 'no_problem',
      label: 'no_problem',
      count: progress.noProblemCount,
      swatchClass: 'bg-amber-600 dark:bg-amber-500',
      textClass: 'text-muted-foreground',
    },
    {
      key: 'error',
      label: 'error',
      count: progress.errorCount,
      swatchClass: 'bg-destructive',
      textClass:
        progress.errorCount > 0 ? 'text-destructive' : 'text-muted-foreground',
    },
    {
      key: 'remaining',
      label: 'remaining',
      count: remaining,
      swatchClass: 'bg-stone-300 dark:bg-stone-700',
      textClass: 'text-muted-foreground',
    },
  ] as const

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
          'flex items-center gap-2 rounded-none border border-border bg-secondary/30 px-3 py-1.5 text-xs',
          className,
        )}
      >
        <span className="font-mono font-medium text-foreground">
          {`Saran: ${processed} / ${progress.total}`}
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
        'space-y-2 rounded-none border border-border bg-secondary/30 p-3 text-xs',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3 pt-1 font-mono">
          <span className="font-medium text-foreground">
            {progress.total === 0 && progress.status === 'completed'
              ? 'No pending Articles to process.'
              : progress.status === 'stopped'
                ? `${processed} / ${progress.total} (stopped)`
                : `${processed} / ${progress.total}`}
          </span>
          {progress.total > 0 && (
            <div className="flex flex-wrap items-center gap-2.5">
              {segments
                .filter((segment) => segment.key !== 'remaining')
                .map((segment) => (
                  <span
                    key={segment.key}
                    className={cn(
                      'inline-flex items-center gap-1',
                      segment.textClass,
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'inline-block h-2 w-2 shrink-0 rounded-none',
                        segment.swatchClass,
                      )}
                    />
                    {segment.count} {segment.label}
                  </span>
                ))}
            </div>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleToggleMinimize}
            aria-label="Minimize"
            title="Minimize"
            className="h-7 w-7 shrink-0 p-0"
          >
            <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
          {isRunning && onStop && (
            <IconActionPopover
              label="Stop"
              description="Stop batch processing"
              variant="outline"
              onClick={onStop}
            >
              <Square className="h-3.5 w-3.5" aria-hidden="true" />
            </IconActionPopover>
          )}
          {!isRunning && (
            <IconActionPopover
              label="Dismiss"
              description="Dismiss progress"
              variant="ghost"
              onClick={onDismiss}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </IconActionPopover>
          )}
        </div>
      </div>
      {progress.total > 0 && (
        <div
          role="progressbar"
          aria-label="Saran batch progress bar"
          aria-valuenow={processed}
          aria-valuemin={0}
          aria-valuemax={progress.total}
          className="flex h-2 w-full gap-0.5 rounded-none"
        >
          {segments
            .filter((segment) => segment.count > 0)
            .map((segment) => (
              <div
                key={segment.key}
                data-status={segment.key}
                title={`${segment.label}: ${segment.count}`}
                className={cn(
                  'h-full min-w-0 rounded-none',
                  segment.swatchClass,
                )}
                style={{
                  width: `${(segment.count / progress.total) * 100}%`,
                }}
              />
            ))}
        </div>
      )}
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
