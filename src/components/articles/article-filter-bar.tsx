import * as React from 'react'
import { Search, X } from 'lucide-react'
import { FeedFilterSelect, type FeedOption } from '@/components/feed-filter-select'
import { CountBadge, formatCountLabel } from '@/components/shared/count-badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import type {
  ArticleSortField,
  SaranStatusFilter,
  SortDirection,
} from '@/server/articles'
import { DEFAULT_FILTERS, type ArticleFilterState } from './article-helpers'

interface ArticleFilterBarProps {
  totalCount: number
  filters: ArticleFilterState
  feeds: readonly FeedOption[]
  isLoading: boolean
  onFiltersChange: (nextFilters: ArticleFilterState) => void
}

/**
 * Filter bar for Articles owning local search input state and notifying the
 * parent page when search, Feed, Saran status, date range, or sort options change.
 */
export function ArticleFilterBar({
  totalCount,
  filters,
  feeds,
  isLoading,
  onFiltersChange,
}: ArticleFilterBarProps) {
  const [searchInput, setSearchInput] = React.useState(filters.query)

  const hasActiveFilters =
    searchInput.trim().length > 0 ||
    filters.query.trim().length > 0 ||
    filters.feedId !== '' ||
    filters.saranStatus !== DEFAULT_FILTERS.saranStatus ||
    filters.from !== '' ||
    filters.to !== '' ||
    filters.sortBy !== DEFAULT_FILTERS.sortBy ||
    filters.sortOrder !== DEFAULT_FILTERS.sortOrder

  function updateFilter(patch: Partial<ArticleFilterState>) {
    onFiltersChange({ ...filters, ...patch })
  }

  function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onFiltersChange({ ...filters, query: searchInput })
  }

  function handleClearFilters() {
    setSearchInput('')
    onFiltersChange(DEFAULT_FILTERS)
  }

  return (
    <form
      onSubmit={handleSearchSubmit}
      className="flex flex-wrap items-center gap-2"
    >
      <div className="flex min-w-[200px] flex-1 items-center gap-1.5">
        <CountBadge
          count={totalCount}
          label={formatCountLabel(totalCount, 'Article', {
            suffix: 'matched',
          })}
        />
        <Input
          id="article-search"
          type="search"
          size="sm"
          aria-label="Search Articles"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search title, content, or author..."
        />
        <Button type="submit" size="sm" disabled={isLoading}>
          <Search />
          Search
        </Button>
      </div>

      <FeedFilterSelect
        id="article-feed"
        value={filters.feedId}
        feeds={feeds}
        onChange={(feedId) => updateFilter({ feedId })}
        className="w-auto max-w-[160px]"
      />

      <Select
        id="article-saran-status"
        size="sm"
        aria-label="Saran Status"
        value={filters.saranStatus}
        onChange={(e) =>
          updateFilter({
            saranStatus: e.target.value as SaranStatusFilter,
          })
        }
        className="w-auto"
      >
        <option value="all">All Statuses</option>
        <option value="pending">Pending</option>
        <option value="completed">Completed</option>
        <option value="no_problem">No Problem</option>
        <option value="error">Error</option>
      </Select>

      <div className="flex items-center gap-1.5">
        <span className="text-xs text-muted-foreground">From</span>
        <Input
          id="article-from"
          type="date"
          size="sm"
          aria-label="From Date"
          value={filters.from}
          onChange={(e) => updateFilter({ from: e.target.value })}
          className="w-auto"
        />
      </div>

      <div className="flex items-center gap-1.5">
        <span className="text-xs text-muted-foreground">To</span>
        <Input
          id="article-to"
          type="date"
          size="sm"
          aria-label="To Date"
          value={filters.to}
          onChange={(e) => updateFilter({ to: e.target.value })}
          className="w-auto"
        />
      </div>

      <Select
        id="article-sort-by"
        size="sm"
        aria-label="Sort By"
        value={filters.sortBy}
        onChange={(e) =>
          updateFilter({
            sortBy: e.target.value as ArticleSortField,
          })
        }
        className="w-auto"
      >
        <option value="publishedAt">Published date</option>
        <option value="collectedAt">Collected date</option>
      </Select>

      <Select
        id="article-sort-order"
        size="sm"
        aria-label="Sort Order"
        value={filters.sortOrder}
        onChange={(e) =>
          updateFilter({
            sortOrder: e.target.value as SortDirection,
          })
        }
        className="w-auto"
      >
        <option value="desc">Newest first</option>
        <option value="asc">Oldest first</option>
      </Select>

      {hasActiveFilters && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleClearFilters}
          disabled={isLoading}
        >
          <X />
          Clear filters
        </Button>
      )}
    </form>
  )
}
