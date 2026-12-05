import type { FeedFetchProgress } from '@/lib/fanout-fetch'
import { cn } from '@/lib/utils'

export interface BulkFetchProgressListProps {
  items: readonly FeedFetchProgress[]
  listClassName?: string
  itemClassName?: string
  titleClassName?: string
}

/**
 * Shared per-Feed status list used by bulk fetch progress views.
 */
export function BulkFetchProgressList({
  items,
  listClassName,
  itemClassName,
  titleClassName,
}: BulkFetchProgressListProps) {
  return (
    <ul className={cn('space-y-1.5 text-xs', listClassName)}>
      {items.map((item) => (
        <li
          key={item.feedId}
          className={cn(
            'flex flex-wrap items-center justify-between gap-2 border border-border/60 bg-background px-3 py-2',
            itemClassName,
          )}
        >
          <span className={cn('font-medium text-foreground', titleClassName)}>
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
  )
}
