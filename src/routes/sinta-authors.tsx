// NOTE: Router
import { createFileRoute } from '@tanstack/react-router'

// NOTE: Components
import { ImportDialog } from '@/components/sinta-authors/import-dialog'
import { ImportPublicationsDialog } from '@/components/sinta-authors/import-publications-dialog'
import { PublicationsSheet } from '@/components/sinta-authors/publications-sheet'
import { SintaAuthorsFilterBar } from '@/components/sinta-authors/sinta-authors-filter-bar'
import { SintaAuthorsTable } from '@/components/sinta-authors/sinta-authors-table'
import { PageHeader } from '@/components/page-header'
import { Card, CardHeader } from '@/components/ui/card'

// NOTE: Hooks
import { useSintaAuthorsPage } from '@/hooks/use-sinta-authors-page'

// NOTE: Server functions & types
import {
  getLastImportFn,
  getLastPublicationImportFn,
  listSintaAuthorsFn,
} from '@/server/sinta-authors'
import type {
  ListSintaAuthorsResult,
  SintaImport,
  SintaPublicationImport,
} from '@/server/sinta-authors-core'

export const Route = createFileRoute('/sinta-authors')({
  loader: async () => {
    const [initialAuthors, lastImport, lastPublicationImport] =
      await Promise.all([
        listSintaAuthorsFn({ data: { page: 1 } }),
        getLastImportFn(),
        getLastPublicationImportFn(),
      ])
    return { initialAuthors, lastImport, lastPublicationImport }
  },
  component: SintaAuthorsRouteComponent,
})

function SintaAuthorsRouteComponent() {
  const { initialAuthors, lastImport, lastPublicationImport } =
    Route.useLoaderData()
  return (
    <SintaAuthorsPage
      initialAuthors={initialAuthors}
      lastImport={lastImport}
      lastPublicationImport={lastPublicationImport}
    />
  )
}

export interface SintaAuthorsPageProps {
  initialAuthors?: ListSintaAuthorsResult
  lastImport?: SintaImport | null
  lastPublicationImport?: SintaPublicationImport | null
}

export function SintaAuthorsPage({
  initialAuthors,
  lastImport = null,
  lastPublicationImport = null,
}: SintaAuthorsPageProps) {
  const {
    authors,
    searchInput,
    setSearchInput,
    filters,
    isLoading,
    loadError,
    departments,
    hasActiveFilters,
    isImportDialogOpen,
    setIsImportDialogOpen,
    isImportPublicationsDialogOpen,
    setIsImportPublicationsDialogOpen,
    selectedAuthor,
    selectedAuthorPublications,
    isPublicationsSheetOpen,
    setIsPublicationsSheetOpen,
    isPublicationsLoading,
    updateFilter,
    handleSearchSubmit,
    handleClearFilters,
    handlePageChange,
    handleAuthorRowClick,
    handleImported,
    handlePublicationsImported,
  } = useSintaAuthorsPage(initialAuthors)

  return (
    <div className="space-y-6">
      {/* NOTE: Page header at the top */}
      <PageHeader
        title="SINTA Authors"
        description="Manage SINTA author records imported from the SINTA database."
        actionsClassName="items-baseline"
      >
        <span>
          {authors.totalCount} Author {authors.totalCount === 1 ? '' : 's'}
        </span>
        {isLoading && (
          <span className="font-mono text-xs text-primary">Loading...</span>
        )}
      </PageHeader>

      {/* NOTE: Load error banner below the header */}
      {loadError && (
        <div
          role="alert"
          className="border border-destructive bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {loadError}
        </div>
      )}

      {/* NOTE: Filters + author table in the main content area */}
      <Card>
        <CardHeader className="border-b border-border">
          <SintaAuthorsFilterBar
            searchInput={searchInput}
            filters={filters}
            departments={departments}
            isLoading={isLoading}
            hasActiveFilters={hasActiveFilters}
            onSearchInputChange={setSearchInput}
            onSearchSubmit={handleSearchSubmit}
            onFilterChange={updateFilter}
            onClearFilters={handleClearFilters}
            onImportAuthorsClick={() => setIsImportDialogOpen(true)}
            onImportPublicationsClick={() =>
              setIsImportPublicationsDialogOpen(true)
            }
          />
        </CardHeader>
        <SintaAuthorsTable
          authors={authors}
          isLoading={isLoading}
          onRowClick={handleAuthorRowClick}
          onPageChange={handlePageChange}
        />
      </Card>

      {/* NOTE: Import dialogs as modal overlays */}
      <ImportDialog
        open={isImportDialogOpen}
        onClose={() => setIsImportDialogOpen(false)}
        onImported={handleImported}
        lastImport={lastImport}
      />

      <ImportPublicationsDialog
        open={isImportPublicationsDialogOpen}
        onClose={() => setIsImportPublicationsDialogOpen(false)}
        onImported={handlePublicationsImported}
        lastPublicationImport={lastPublicationImport}
      />

      {/* NOTE: Publications sheet sliding in from the right */}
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
