import type * as React from 'react'
import { Search, X } from 'lucide-react'
import { FeedFilterSelect } from '@/components/feed-filter-select'
import { CountBadge, formatCountLabel } from '@/components/shared/count-badge'
import { Button } from '@/components/ui/button'
import { CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import type { Feed } from '@/db/schema'
import type { SaranScope } from '@/server/saran-core'
import type { SaranFilterState } from './saran-filters'

interface SaranFilterBarProps {
  scope: SaranScope
  totalCount: number
  searchInput: string
  filters: SaranFilterState
  feeds: readonly Feed[]
  personas: readonly string[]
  isLoading: boolean
  hasActiveFilters: boolean
  selectionAction?: React.ReactNode
  onScopeChange: (scope: SaranScope) => void
  onSearchInputChange: (value: string) => void
  onSearchSubmit: (event: React.FormEvent<HTMLFormElement>) => void
  onFilterChange: <K extends keyof SaranFilterState>(
    key: K,
    value: SaranFilterState[K],
  ) => void
  onClearFilters: () => void
}

/**
 * Filter bar for switching Saran scope, searching Saran text, and filtering by
 * Feed/Persona (generated) or creation date range (manual).
 */
export function SaranFilterBar({
  scope,
  totalCount,
  searchInput,
  filters,
  feeds,
  personas,
  isLoading,
  hasActiveFilters,
  selectionAction,
  onScopeChange,
  onSearchInputChange,
  onSearchSubmit,
  onFilterChange,
  onClearFilters,
}: SaranFilterBarProps) {
  const isManual = scope === 'manual'

  return (
    <CardHeader className="border-b border-border">
      <form
        onSubmit={onSearchSubmit}
        className="flex flex-wrap items-center gap-2"
      >
        <div
          role="group"
          aria-label="Saran scope"
          className="flex items-center gap-1"
        >
          <Button
            type="button"
            size="sm"
            variant={isManual ? 'outline' : 'default'}
            aria-pressed={!isManual}
            onClick={() => onScopeChange('generated')}
          >
            Generated
          </Button>
          <Button
            type="button"
            size="sm"
            variant={isManual ? 'default' : 'outline'}
            aria-pressed={isManual}
            onClick={() => onScopeChange('manual')}
          >
            Manual
          </Button>
        </div>

        <div className="flex min-w-[200px] flex-1 items-center gap-1.5">
          <CountBadge
            count={totalCount}
            label={formatCountLabel(totalCount, 'Saran', {
              plural: 'Saran',
              suffix: 'recorded',
            })}
          />
          <Input
            id="saran-search"
            type="search"
            size="sm"
            aria-label="Search Saran"
            value={searchInput}
            onChange={(e) => onSearchInputChange(e.target.value)}
            placeholder={
              isManual
                ? 'Search manual Saran text...'
                : 'Search masalah, saran, or kutipan...'
            }
          />
          <Button type="submit" size="sm" disabled={isLoading}>
            <Search />
            Search
          </Button>
        </div>

        {isManual ? (
          <>
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground">From</span>
              <Input
                id="saran-from-date"
                type="date"
                size="sm"
                aria-label="From Date"
                value={filters.from}
                onChange={(e) => onFilterChange('from', e.target.value)}
                className="w-auto"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground">To</span>
              <Input
                id="saran-to-date"
                type="date"
                size="sm"
                aria-label="To Date"
                value={filters.to}
                onChange={(e) => onFilterChange('to', e.target.value)}
                className="w-auto"
              />
            </div>
          </>
        ) : (
          <>
            <FeedFilterSelect
              id="saran-feed-filter"
              value={filters.feedId}
              feeds={feeds}
              onChange={(feedId) => onFilterChange('feedId', feedId)}
              className="w-auto max-w-[160px]"
            />

            <Select
              id="saran-persona-filter"
              size="sm"
              aria-label="Persona"
              value={filters.persona}
              onChange={(e) => onFilterChange('persona', e.target.value)}
              className="w-auto max-w-[180px]"
            >
              <option value="">All Personas</option>
              {personas.map((persona) => (
                <option key={persona} value={persona}>
                  {persona}
                </option>
              ))}
            </Select>
          </>
        )}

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

        {selectionAction && (
          <div className="ml-auto motion-safe:animate-[saran-selection-action-in_150ms_ease-out_both]">
            {selectionAction}
          </div>
        )}
      </form>
    </CardHeader>
  )
}
