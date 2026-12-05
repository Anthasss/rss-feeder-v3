import type * as React from 'react'
import { Search, X } from 'lucide-react'
import { FeedFilterSelect } from '@/components/feed-filter-select'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { FetchRunStatus } from '@/server/history-core'

export interface FetchRunFilterState {
  query: string
  feedId: string
  status: 'all' | FetchRunStatus
  from: string
  to: string
}

export const DEFAULT_FETCH_RUN_FILTERS: FetchRunFilterState = {
  query: '',
  feedId: '',
  status: 'all',
  from: '',
  to: '',
}

const COMPACT_SELECT_CLASS =
  'h-8 rounded-none border border-input bg-background px-2.5 py-1 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50'

interface FeedOption {
  id: number
  title: string
}

interface FetchRunFilterBarProps {
  searchInput: string
  filters: FetchRunFilterState
  feeds: readonly FeedOption[]
  isLoading: boolean
  hasActiveFilters: boolean
  onSearchInputChange: (value: string) => void
  onSearchSubmit: (event: React.FormEvent<HTMLFormElement>) => void
  onFilterChange: <K extends keyof FetchRunFilterState>(
    key: K,
    value: FetchRunFilterState[K],
  ) => void
  onClearFilters: () => void
}

/**
 * Filter bar for Fetch Run history supporting keyword search, Feed, status,
 * date range, and inline filter reset.
 */
export function FetchRunFilterBar({
  searchInput,
  filters,
  feeds,
  isLoading,
  hasActiveFilters,
  onSearchInputChange,
  onSearchSubmit,
  onFilterChange,
  onClearFilters,
}: FetchRunFilterBarProps) {
  return (
    <form
      onSubmit={onSearchSubmit}
      className="flex flex-wrap items-center gap-2"
    >
      <div className="flex min-w-[200px] flex-1 items-center gap-1.5">
        <Input
          id="history-search"
          type="search"
          size="sm"
          aria-label="Search Fetch Runs"
          value={searchInput}
          onChange={(e) => onSearchInputChange(e.target.value)}
          placeholder="Search Feed or error message..."
          className="w-full"
        />
        <Button type="submit" size="sm" disabled={isLoading}>
          <Search />
          Search
        </Button>
      </div>

      <FeedFilterSelect
        id="history-feed-filter"
        value={filters.feedId}
        feeds={feeds}
        onChange={(feedId) => onFilterChange('feedId', feedId)}
        className={`${COMPACT_SELECT_CLASS} w-auto max-w-[160px]`}
      />

      <select
        id="history-status-filter"
        aria-label="Status"
        className={`${COMPACT_SELECT_CLASS} w-auto`}
        value={filters.status}
        onChange={(e) =>
          onFilterChange('status', e.target.value as 'all' | FetchRunStatus)
        }
      >
        <option value="all">All statuses</option>
        <option value="success">success</option>
        <option value="error">error</option>
      </select>

      <div className="flex items-center gap-1.5">
        <span className="text-xs text-muted-foreground">From</span>
        <Input
          id="history-from-filter"
          type="date"
          size="sm"
          aria-label="From"
          className="w-auto"
          value={filters.from}
          onChange={(e) => onFilterChange('from', e.target.value)}
        />
      </div>

      <div className="flex items-center gap-1.5">
        <span className="text-xs text-muted-foreground">To</span>
        <Input
          id="history-to-filter"
          type="date"
          size="sm"
          aria-label="To"
          className="w-auto"
          value={filters.to}
          onChange={(e) => onFilterChange('to', e.target.value)}
        />
      </div>

      {hasActiveFilters && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onClearFilters}
          disabled={isLoading}
        >
          <X />
          Clear filters
        </Button>
      )}
    </form>
  )
}
