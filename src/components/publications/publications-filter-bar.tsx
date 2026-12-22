import type * as React from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'

export type PublicationsSortBy = 'author' | 'year' | 'department'
export type PublicationsSortOrder = 'asc' | 'desc'

export interface PublicationsFilterState {
  query: string
  department: string | null
  year: number | null
  sortBy: PublicationsSortBy
  sortOrder: PublicationsSortOrder
}

export function defaultPublicationsFilters(): PublicationsFilterState {
  return {
    query: '',
    department: null,
    year: null,
    sortBy: 'author',
    sortOrder: 'asc',
  }
}

interface PublicationsFilterBarProps {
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
          onFilterChange(
            'sortBy',
            event.target.value as PublicationsSortBy,
          )
        }
      >
        <option value="author">Sort by Author</option>
        <option value="year">Sort by Year</option>
        <option value="department">Sort by Department</option>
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
            event.target.value as PublicationsSortOrder,
          )
        }
      >
        <option value="asc">Ascending</option>
        <option value="desc">Descending</option>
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
