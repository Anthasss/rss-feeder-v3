import * as React from 'react'
import { Maximize2, Minimize2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { FeedFetchProgress } from '@/lib/fanout-fetch'

export interface BulkFetchProgressToastProps {
  items: FeedFetchProgress[]
  isFetching: boolean
  onDismiss: () => void
  isMinimized?: boolean
  onToggleMinimize?: () => void
  className?: string
}

/**
 * Floating toast displaying live per-Feed progress for bulk active Feed fetching.
 */
export function BulkFetchProgressToast({
  items,
  isFetching,
  onDismiss,
  isMinimized: controlledMinimized,
  onToggleMinimize,
  className,
}: BulkFetchProgressToastProps) {
  const [localMinimized, setLocalMinimized] = React.useState(false)
  const isMinimized = controlledMinimized ?? localMinimized

  if (items.length === 0) {
    return null
  }

  const completedCount = items.filter(
    (item) => item.status === 'succeeded' || item.status === 'failed',
  ).length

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
        aria-label="Bulk fetch progress"
        className={cn(
          'pointer-events-auto flex w-auto items-center gap-2 rounded-none border border-border bg-card px-3 py-1.5 text-xs shadow-lg',
          className,
        )}
      >
        <span className="font-mono font-medium text-foreground">
          {`Fetch: ${completedCount} / ${items.length}`}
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
      aria-label="Bulk fetch progress"
      className={cn(
        'pointer-events-auto w-[min(24rem,calc(100vw-2rem))] space-y-2 rounded-none border border-border bg-card p-3 text-xs shadow-lg',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="pt-1 font-mono font-medium text-foreground">
          Bulk Fetch Progress ({completedCount} / {items.length} completed)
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
          {!isFetching && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onDismiss}
              aria-label="Dismiss"
              title="Dismiss"
              className="h-7 w-7 shrink-0 p-0"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
      <ul className="max-h-56 space-y-1.5 overflow-y-auto pr-0.5 text-xs">
        {items.map((item) => (
          <li
            key={item.feedId}
            className="flex flex-wrap items-center justify-between gap-2 border border-border/60 bg-background px-2.5 py-1.5"
          >
            <span className="min-w-0 truncate font-medium text-foreground">
              {item.feedTitle}
            </span>
            {item.status === 'pending' && (
              <span className="font-mono text-muted-foreground">Pending</span>
            )}
            {item.status === 'fetching' && (
              <span className="font-mono text-primary">Fetching...</span>
            )}
            {item.status === 'succeeded' && (
              <span className="font-mono text-foreground">
                {item.addedCount} added, {item.skippedCount} skipped
              </span>
            )}
            {item.status === 'failed' && (
              <span className="font-mono text-destructive">
                {item.errorMessage ?? 'Unable to fetch Feed.'}
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
