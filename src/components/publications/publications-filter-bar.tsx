import type * as React from 'react'
import {
  PUBLICATION_SORT_KEYS,
  PUBLICATION_SORT_KEY_LABELS,
  PUBLICATION_SORT_ORDERS,
  PUBLICATION_SORT_ORDER_LABELS,
  type PublicationSortKey,
  type PublicationSortOrder,
  type PublicationsFilterState,
} from '@/lib/publication-filters'
import { Button } from '@/components/ui/button'
import { CountBadge, formatCountLabel } from '@/components/shared/count-badge'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'

interface PublicationsFilterBarProps {
  totalCount: number
  searchInput: string
  filters: PublicationsFilterState
  departments: string[]
  years: number[]
  isLoading: boolean
  hasActiveFilters: boolean
  onSearchInputChange: (value: string) => void
  onSearchSubmit: (event: React.FormEvent<HTMLFormElement>) => void
  onFilterChange: <K extends keyof PublicationsFilterState>(
    key: K,
    value: PublicationsFilterState[K],
  ) => void
  onClearFilters: () => void
}

/**
 * Filter controls for the SINTA Publications page: search across every title
 * variant and the author name, department and year selects populated from the
 * data, sort column and direction, and a clear-filters action.
 */
export function PublicationsFilterBar({
  totalCount,
  searchInput,
  filters,
  departments,
  years,
  isLoading,
  hasActiveFilters,
  onSearchInputChange,
  onSearchSubmit,
  onFilterChange,
  onClearFilters,
}: PublicationsFilterBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <form onSubmit={onSearchSubmit} className="flex items-center gap-1.5">
        <CountBadge
          count={totalCount}
          label={formatCountLabel(totalCount, 'Publication')}
        />
        <Input
          id="publications-search"
          type="search"
          size="sm"
          aria-label="Search publications"
          value={searchInput}
          onChange={(event) => onSearchInputChange(event.target.value)}
          placeholder="Search title or author..."
          className="w-full min-w-[220px]"
        />
        <Button type="submit" size="sm" disabled={isLoading}>
          Search
        </Button>
      </form>

      {departments.length > 0 && (
        <Select
          id="publications-department-filter"
          size="sm"
          aria-label="Department"
          className="w-auto max-w-[180px]"
          value={filters.department ?? ''}
          onChange={(event) =>
            onFilterChange('department', event.target.value || null)
          }
        >
          <option value="">All Departments</option>
          {departments.map((department) => (
            <option key={department} value={department}>
              {department}
            </option>
          ))}
        </Select>
      )}

      {years.length > 0 && (
        <Select
          id="publications-year-filter"
          size="sm"
          aria-label="Year"
          className="w-auto"
          value={filters.year?.toString() ?? ''}
          onChange={(event) =>
            onFilterChange(
              'year',
              event.target.value ? Number(event.target.value) : null,
            )
          }
        >
          <option value="">All Years</option>
          {years.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </Select>
      )}

      <Select
        id="publications-sort-by"
        size="sm"
        aria-label="Sort by"
        className="w-auto"
        value={filters.sortBy}
        onChange={(event) =>
          onFilterChange('sortBy', event.target.value as PublicationSortKey)
        }
      >
        {PUBLICATION_SORT_KEYS.map((sortKey) => (
          <option key={sortKey} value={sortKey}>
            Sort by {PUBLICATION_SORT_KEY_LABELS[sortKey]}
          </option>
        ))}
      </Select>

      <Select
        id="publications-sort-order"
        size="sm"
        aria-label="Sort order"
        className="w-auto"
        value={filters.sortOrder}
        onChange={(event) =>
          onFilterChange(
            'sortOrder',
            event.target.value as PublicationSortOrder,
          )
        }
      >
        {PUBLICATION_SORT_ORDERS.map((sortOrder) => (
          <option key={sortOrder} value={sortOrder}>
            {PUBLICATION_SORT_ORDER_LABELS[sortOrder]}
          </option>
        ))}
      </Select>

      {hasActiveFilters && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onClearFilters}
          disabled={isLoading}
        >
          Clear filters
        </Button>
      )}
    </div>
  )
}
