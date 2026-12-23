import type * as React from 'react'
import { FileText, User } from 'lucide-react'
import { CountBadge, formatCountLabel } from '@/components/shared/count-badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'

export interface SintaAuthorsFilterState {
  query: string
  department: string | null
  sortBy: 'name' | 'department' | 'sinta_id'
  sortOrder: 'asc' | 'desc'
  page: number
}

export function defaultSintaAuthorsFilters(): SintaAuthorsFilterState {
  return {
    query: '',
    department: null,
    sortBy: 'name',
    sortOrder: 'asc',
    page: 1,
  }
}

interface SintaAuthorsFilterBarProps {
  totalCount: number
  searchInput: string
  filters: SintaAuthorsFilterState
  departments: string[]
  isLoading: boolean
  hasActiveFilters: boolean
  onSearchInputChange: (value: string) => void
  onSearchSubmit: (event: React.FormEvent<HTMLFormElement>) => void
  onFilterChange: <K extends keyof SintaAuthorsFilterState>(
    key: K,
    value: SintaAuthorsFilterState[K],
  ) => void
  onClearFilters: () => void
  onImportAuthorsClick: () => void
  onImportPublicationsClick: () => void
}

/**
 * Filter and import controls for the SINTA Authors page.
 */
export function SintaAuthorsFilterBar({
  totalCount,
  searchInput,
  filters,
  departments,
  isLoading,
  hasActiveFilters,
  onSearchInputChange,
  onSearchSubmit,
  onFilterChange,
  onClearFilters,
  onImportAuthorsClick,
  onImportPublicationsClick,
}: SintaAuthorsFilterBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <form onSubmit={onSearchSubmit} className="flex items-center gap-1.5">
        <CountBadge
          count={totalCount}
          label={formatCountLabel(totalCount, 'Author')}
        />
        <Input
          id="sinta-authors-search"
          type="search"
          size="sm"
          aria-label="Search author name"
          value={searchInput}
          onChange={(e) => onSearchInputChange(e.target.value)}
          placeholder="Search author name..."
          className="w-full min-w-[200px]"
        />
        <Button type="submit" size="sm" disabled={isLoading}>
          Search
        </Button>
      </form>

      {departments.length > 0 && (
        <Select
          id="sinta-authors-department-filter"
          size="sm"
          aria-label="Department"
          className="w-auto max-w-[160px]"
          value={filters.department ?? ''}
          onChange={(e) => onFilterChange('department', e.target.value || null)}
        >
          <option value="">All Departments</option>
          {departments.map((dept) => (
            <option key={dept} value={dept}>
              {dept}
            </option>
          ))}
        </Select>
      )}

      <Select
        id="sinta-authors-sort-by"
        size="sm"
        aria-label="Sort by"
        className="w-auto"
        value={filters.sortBy}
        onChange={(e) =>
          onFilterChange(
            'sortBy',
            e.target.value as 'name' | 'department' | 'sinta_id',
          )
        }
      >
        <option value="name">Sort by Name</option>
        <option value="department">Sort by Department</option>
        <option value="sinta_id">Sort by SINTA ID</option>
      </Select>

      <Select
        id="sinta-authors-sort-order"
        size="sm"
        aria-label="Sort order"
        className="w-auto"
        value={filters.sortOrder}
        onChange={(e) =>
          onFilterChange('sortOrder', e.target.value as 'asc' | 'desc')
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

      <div className="flex items-center gap-2 ml-auto">
        <Button
          type="button"
          variant="default"
          size="sm"
          onClick={onImportPublicationsClick}
        >
          <FileText className="mr-2 h-4 w-4" />
          Import Publications
        </Button>
        <Button
          type="button"
          variant="default"
          size="sm"
          onClick={onImportAuthorsClick}
        >
          <User className="mr-2 h-4 w-4" />
          Import Authors
        </Button>
      </div>
    </div>
  )
}
