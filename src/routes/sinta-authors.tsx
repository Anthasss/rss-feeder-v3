import * as React from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Card, CardHeader, CardContent, CardFooter } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { ChevronLeft, ChevronRight, Download } from 'lucide-react'
import { FETCH_RUNS_PAGE_SIZE } from '@/lib/page-sizes'
import {
  listSintaAuthorsFn,
  getLastImportFn,
  listSintaPublicationsFn,
  getLastPublicationImportFn,
} from '@/server/sinta-authors'
import { ImportDialog } from '@/components/sinta-authors/import-dialog'
import { ImportPublicationsDialog } from '@/components/sinta-authors/import-publications-dialog'
import { PublicationsSheet } from '@/components/sinta-authors/publications-sheet'
import { getErrorMessage } from '@/lib/error'
import type { ListSintaAuthorsResult } from '@/server/sinta-authors-core'
import type { SintaImport } from '@/db'
import type { SintaPublication } from '@/db'

interface SintaAuthorsFilterState {
  query: string
  department: string | null
  sortBy: 'name' | 'department' | 'sinta_id'
  sortOrder: 'asc' | 'desc'
  page: number
}

function defaultSintaAuthorsFilters(): SintaAuthorsFilterState {
  return {
    query: '',
    department: null,
    sortBy: 'name',
    sortOrder: 'asc',
    page: 1,
  }
}

export const Route = createFileRoute('/sinta-authors')({
  loader: async () => {
    const [initialAuthors, lastImport, lastPublicationImport] = await Promise.all([
      listSintaAuthorsFn({ data: { page: 1 } }),
      getLastImportFn(),
      getLastPublicationImportFn(),
    ])
    return { initialAuthors, lastImport, lastPublicationImport }
  },
  component: SintaAuthorsRouteComponent,
})

function SintaAuthorsRouteComponent() {
  const { initialAuthors, lastImport, lastPublicationImport } = Route.useLoaderData()
  return <SintaAuthorsPage initialAuthors={initialAuthors} lastImport={lastImport} lastPublicationImport={lastPublicationImport} />
}

export interface SintaAuthorsPageProps {
  initialAuthors?: ListSintaAuthorsResult
  lastImport?: SintaImport | null
  lastPublicationImport?: import('@/db').SintaPublicationImport | null
}

export function SintaAuthorsPage({
  initialAuthors,
  lastImport = null,
  lastPublicationImport = null,
}: SintaAuthorsPageProps) {
  const [authors, setAuthors] = React.useState<ListSintaAuthorsResult>(
    initialAuthors ?? { items: [], totalCount: 0, page: 1, pageSize: FETCH_RUNS_PAGE_SIZE, totalPages: 0 },
  )
  const [searchInput, setSearchInput] = React.useState('')
  const [filters, setFilters] = React.useState<SintaAuthorsFilterState>(
    defaultSintaAuthorsFilters(),
  )
  const [isLoading, setIsLoading] = React.useState(false)
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const [isImportDialogOpen, setIsImportDialogOpen] = React.useState(false)
  const [isImportPublicationsDialogOpen, setIsImportPublicationsDialogOpen] = React.useState(false)
  const [selectedAuthor, setSelectedAuthor] = React.useState<{
    id: number
    name: string
    department: string
    sintaId: number
  } | null>(null)
  const [selectedAuthorPublications, setSelectedAuthorPublications] = React.useState<SintaPublication[]>([])
  const [isPublicationsSheetOpen, setIsPublicationsSheetOpen] = React.useState(false)
  const [isPublicationsLoading, setIsPublicationsLoading] = React.useState(false)
  const requestSeqRef = React.useRef(0)

  const hasActiveFilters =
    filters.query !== '' ||
    filters.department !== null ||
    filters.sortBy !== 'name' ||
    filters.sortOrder !== 'asc'

  // Get unique departments from current authors for filter dropdown
  const departments = React.useMemo(() => {
    const depts = new Set<string>()
    authors.items.forEach((author) => depts.add(author.department))
    return Array.from(depts).sort()
  }, [authors.items])

  async function loadAuthors(nextFilters: SintaAuthorsFilterState, page: number) {
    const requestId = ++requestSeqRef.current
    setIsLoading(true)
    setLoadError(null)

    try {
      const data = await listSintaAuthorsFn({
        data: {
          query: nextFilters.query || undefined,
          department: nextFilters.department || undefined,
          sortBy: nextFilters.sortBy,
          sortOrder: nextFilters.sortOrder,
          page,
          pageSize: FETCH_RUNS_PAGE_SIZE,
        },
      })
      if (requestId === requestSeqRef.current) {
        setAuthors(data)
      }
    } catch (error) {
      if (requestId === requestSeqRef.current) {
        setLoadError(getErrorMessage(error, 'Failed to load SINTA authors.'))
      }
    } finally {
      if (requestId === requestSeqRef.current) {
        setIsLoading(false)
      }
    }
  }

  async function handleAuthorRowClick(author: {
    id: number
    name: string
    department: string
    sintaId: number
  }) {
    setSelectedAuthor(author)
    setIsPublicationsSheetOpen(true)
    setIsPublicationsLoading(true)

    try {
      const data = await listSintaPublicationsFn({
        data: { authorId: author.id, page: 1, pageSize: 100 },
      })
      setSelectedAuthorPublications(data.items)
    } catch (error) {
      setSelectedAuthorPublications([])
      console.error('Failed to load publications:', error)
    } finally {
      setIsPublicationsLoading(false)
    }
  }

  function updateFilter<K extends keyof SintaAuthorsFilterState>(
    key: K,
    value: SintaAuthorsFilterState[K],
  ) {
    const nextFilters = { ...filters, [key]: value }
    setFilters(nextFilters)
    void loadAuthors(nextFilters, 1)
  }

  function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    updateFilter('query', searchInput.trim())
  }

  function handleClearFilters() {
    setSearchInput('')
    setFilters(defaultSintaAuthorsFilters())
    void loadAuthors(defaultSintaAuthorsFilters(), 1)
  }

  function handleImported(_result: { importedCount: number; importId: number }) {
    // Refresh authors after import
    void loadAuthors(filters, 1)
    setIsImportDialogOpen(false)
  }

  async function handlePublicationsImported(_result: { importedCount: number; importId: number; skippedCount: number }) {
    // Refresh publications if an author is selected
    if (selectedAuthor) {
      try {
        const data = await listSintaPublicationsFn({
          data: { authorId: selectedAuthor.id, page: 1, pageSize: 100 },
        })
        setSelectedAuthorPublications(data.items)
      } catch (error) {
        console.error('Failed to reload publications:', error)
      }
    }
    setIsImportPublicationsDialogOpen(false)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">SINTA Authors</h1>
          <p className="text-sm text-muted-foreground">
            Manage SINTA author records imported from the SINTA database.
          </p>
        </div>
        <div className="flex items-baseline gap-2.5 text-sm text-muted-foreground">
          <span>
            {authors.totalCount} Author{' '}
            {authors.totalCount === 1 ? '' : 's'}
          </span>
          {isLoading && (
            <span className="font-mono text-xs text-primary">Loading...</span>
          )}
        </div>
      </div>

      {/* Last import metadata */}
      {lastImport && (
        <div
          role="alert"
          className="border border-primary/10 px-4 py-3 text-sm text-primary"
        >
          <div className="flex items-center gap-2">
            <span className="font-medium">Last imported:</span>
            <span>
              {lastImport.rowCount} rows at{' '}
              {lastImport.importedAt
                ? new Date(lastImport.importedAt).toLocaleString()
                : 'unknown time'}
            </span>
          </div>
        </div>
      )}

      {lastPublicationImport && (
        <div
          role="alert"
          className="border border-primary/10 px-4 py-3 text-sm text-primary"
        >
          <div className="flex items-center gap-2">
            <span className="font-medium">Last publications import:</span>
            <span>
              {lastPublicationImport.rowCount} rows at{' '}
              {lastPublicationImport.importedAt
                ? new Date(lastPublicationImport.importedAt).toLocaleString()
                : 'unknown time'}
            </span>
          </div>
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          className="border border-destructive bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {loadError}
        </div>
      )}

      <Card>
        <CardHeader className="border-b border-border">
          <div className="flex flex-wrap items-center gap-2">
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-1.5">
              <Input
                id="sinta-authors-search"
                type="search"
                size="sm"
                aria-label="Search author name"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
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
                onChange={(e) =>
                  updateFilter('department', e.target.value || null)
                }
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
                updateFilter('sortBy', e.target.value as 'name' | 'department' | 'sinta_id')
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
                updateFilter('sortOrder', e.target.value as 'asc' | 'desc')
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
                onClick={handleClearFilters}
                disabled={isLoading}
              >
                Clear filters
              </Button>
            )}

            <div className="flex items-center gap-2 ml-auto">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsImportPublicationsDialogOpen(true)}
              >
                <Download className="mr-2 h-4 w-4" />
                Import Publications
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsImportDialogOpen(true)}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="mr-2 h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="17 3 21 3 21 9" />
                  <line x1="10" y1="13" x2="21" y2="13" />
                  <line x1="10" y1="17" x2="21" y2="17" />
                </svg>
                Import Authors
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading && authors.items.length === 0 ? (
            <div className="p-6 text-sm text-muted-foreground">Loading authors...</div>
          ) : authors.items.length === 0 ? (
            <div className="p-6 text-sm text-muted-foreground">
              No authors found matching the current filters.
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
                      <th className="px-4 py-3 cursor-pointer">
                        Name
                      </th>
                      <th className="px-4 py-3 cursor-pointer">
                        Department
                      </th>
                      <th className="px-4 py-3 cursor-pointer">
                        SINTA ID
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {authors.items.map((author) => (
                      <tr
                        key={author.sintaId}
                        className="border-b border-border last:border-b-0 hover:bg-muted/30 cursor-pointer"
                        onClick={() => handleAuthorRowClick({
                          id: author.id,
                          name: author.name,
                          department: author.department,
                          sintaId: author.sintaId,
                        })}
                      >
                        <td className="px-4 py-3 font-medium text-foreground">
                          {author.name}
                        </td>
                        <td className="px-4 py-3">
                          {author.department}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-muted-foreground whitespace-nowrap">
                          {author.sintaId}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <CardFooter className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
                <PaginationSintaAuthors
                  totalCount={authors.totalCount}
                  page={authors.page}
                  pageSize={authors.pageSize}
                  isLoading={isLoading}
                  onPageChange={(page) => void loadAuthors(filters, page)}
                />
              </CardFooter>
            </>
          )}
        </CardContent>
      </Card>

      <ImportDialog
        open={isImportDialogOpen}
        onClose={() => setIsImportDialogOpen(false)}
        onImported={handleImported}
      />

      <ImportPublicationsDialog
        open={isImportPublicationsDialogOpen}
        onClose={() => setIsImportPublicationsDialogOpen(false)}
        onImported={handlePublicationsImported}
      />

      <PublicationsSheet
        author={selectedAuthor}
        publications={selectedAuthorPublications}
        isOpen={isPublicationsSheetOpen}
        onClose={() => setIsPublicationsSheetOpen(false)}
        isLoading={isPublicationsLoading}
      />
    </div>
  )
}

interface PaginationSintaAuthorsProps {
  totalCount: number
  page: number
  pageSize: number
  isLoading: boolean
  onPageChange: (page: number) => void
}

function PaginationSintaAuthors({
  totalCount,
  page,
  pageSize,
  isLoading,
  onPageChange,
}: PaginationSintaAuthorsProps) {
  const totalPages = Math.ceil(totalCount / pageSize) || 1

  if (totalPages <= 1) return null

  const rangeStart = totalCount === 0 ? 0 : (page - 1) * pageSize + 1
  const rangeEnd = Math.min(page * pageSize, totalCount)

  return (
    <>
      <div className="text-xs text-muted-foreground">
        Showing {rangeStart}–{rangeEnd} of {totalCount} · Page {page} of {totalPages}
      </div>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isLoading || page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="mr-1 h-4 w-4" />
          Previous
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isLoading || page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
          <ChevronRight className="ml-1 h-4 w-4" />
        </Button>
      </div>
    </>
  )
}