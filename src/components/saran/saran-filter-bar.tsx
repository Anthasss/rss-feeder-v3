import type * as React from 'react'
import { Search, X } from 'lucide-react'
import { FeedFilterSelect } from '@/components/feed-filter-select'
import { Button } from '@/components/ui/button'
import { CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import type { Feed } from '@/db/schema'
import type { SaranFilterState } from './saran-filters'

const SELECT_CLASS =
  'h-8 rounded-none border border-input bg-background px-2.5 py-1 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50'

interface SaranFilterBarProps {
  searchInput: string
  filters: SaranFilterState
  feeds: readonly Feed[]
  personas: readonly string[]
  isLoading: boolean
  hasActiveFilters: boolean
  onSearchInputChange: (value: string) => void
  onSearchSubmit: (event: React.FormEvent<HTMLFormElement>) => void
  onFilterChange: <K extends keyof SaranFilterState>(
    key: K,
    value: SaranFilterState[K],
  ) => void
  onClearFilters: () => void
}

/**
 * Filter bar for searching Saran text and filtering by Feed or Persona.
 */
export function SaranFilterBar({
  searchInput,
  filters,
  feeds,
  personas,
  isLoading,
  hasActiveFilters,
  onSearchInputChange,
  onSearchSubmit,
  onFilterChange,
  onClearFilters,
}: SaranFilterBarProps) {
  return (
    <CardHeader className="border-b border-border">
      <form
        onSubmit={onSearchSubmit}
        className="flex flex-wrap items-center gap-2"
      >
        <div className="flex min-w-[200px] flex-1 items-center gap-1.5">
          <Input
            id="saran-search"
            type="search"
            size="sm"
            aria-label="Search Saran"
            value={searchInput}
            onChange={(e) => onSearchInputChange(e.target.value)}
            placeholder="Search masalah, saran, or kutipan..."
          />
          <Button type="submit" size="sm" disabled={isLoading}>
            <Search />
            Search
          </Button>
        </div>

        <FeedFilterSelect
          id="saran-feed-filter"
          value={filters.feedId}
          feeds={feeds}
          onChange={(feedId) => onFilterChange('feedId', feedId)}
          className={`${SELECT_CLASS} w-auto max-w-[160px]`}
        />

        <select
          id="saran-persona-filter"
          aria-label="Persona"
          value={filters.persona}
          onChange={(e) => onFilterChange('persona', e.target.value)}
          className={`${SELECT_CLASS} w-auto max-w-[180px]`}
        >
          <option value="">All Personas</option>
          {personas.map((persona) => (
            <option key={persona} value={persona}>
              {persona}
            </option>
          ))}
        </select>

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
    </CardHeader>
  )
}
