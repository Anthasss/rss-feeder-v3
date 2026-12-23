import {
  DataTableShell,
  type DataTableColumn,
} from '@/components/data-table-shell'
import { PaginationFooter } from '@/components/pagination-footer'
import { LoadingSpinner } from '@/components/shared/loading-spinner'
import {
  resolvePublicationTitle,
  type TitleLanguage,
} from '@/lib/publication-title'
import type { ListAllSintaPublicationsResult } from '@/server/sinta-authors-core'

interface PublicationsTableProps {
  publications: ListAllSintaPublicationsResult
  titleLanguage: TitleLanguage
  isLoading: boolean
  onPageChange: (page: number) => void
}

const PUBLICATION_COLUMNS: readonly DataTableColumn[] = [
  { label: 'Title' },
  { label: 'Author' },
  { label: 'Department' },
  { label: 'Year' },
  { label: 'Venue' },
  { label: 'Quartile' },
  { label: 'Citations' },
]

/**
 * SINTA Publications table with loading/empty states and server-side
 * pagination. Titles are resolved in the selected Title Language, falling back
 * to the original title, and link to the publication URL when one exists.
 */
export function PublicationsTable({
  publications,
  titleLanguage,
  isLoading,
  onPageChange,
}: PublicationsTableProps) {
  if (isLoading) {
    return <LoadingSpinner label="Loading Publications..." />
  }

  return (
    <>
      <DataTableShell
        isEmpty={publications.items.length === 0}
        emptyMessage="No publications found."
        columns={PUBLICATION_COLUMNS}
      >
        {publications.items.map((publication) => {
          const displayTitle = resolvePublicationTitle(
            publication,
            titleLanguage,
          )
          return (
            <tr
              key={publication.id}
              className="border-b border-border last:border-b-0 hover:bg-muted/30"
            >
              <td className="px-4 py-3 font-medium text-foreground">
                {publication.url ? (
                  <a
                    href={publication.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:underline"
                  >
                    {displayTitle}
                  </a>
                ) : (
                  displayTitle
                )}
              </td>
              <td className="px-4 py-3">{publication.authorName}</td>
              <td className="px-4 py-3">{publication.department ?? '—'}</td>
              <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                {publication.year ?? '—'}
              </td>
              <td className="px-4 py-3">{publication.venue ?? '—'}</td>
              <td className="px-4 py-3">{publication.quartile ?? '—'}</td>
              <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                {publication.cited ?? '—'}
              </td>
            </tr>
          )
        })}
      </DataTableShell>
      {publications.totalPages > 1 && (
        <PaginationFooter
          page={publications.page}
          pageSize={publications.pageSize}
          totalCount={publications.totalCount}
          totalPages={publications.totalPages}
          isLoading={isLoading}
          onPageChange={onPageChange}
        />
      )}
    </>
  )
}
