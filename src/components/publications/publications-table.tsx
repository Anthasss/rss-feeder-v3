import { PaginationFooter } from '@/components/pagination-footer'
import { CardContent } from '@/components/ui/card'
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
  return (
    <CardContent className="p-0">
      {isLoading && publications.items.length === 0 ? (
        <div className="p-6 text-sm text-muted-foreground">
          Loading publications...
        </div>
      ) : publications.items.length === 0 ? (
        <div className="p-6 text-sm text-muted-foreground">
          No publications found.
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Author</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Year</th>
                  <th className="px-4 py-3">Venue</th>
                  <th className="px-4 py-3">Quartile</th>
                  <th className="px-4 py-3">Citations</th>
                </tr>
              </thead>
              <tbody>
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
                    <td className="px-4 py-3">
                      {publication.department ?? '—'}
                    </td>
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
              </tbody>
            </table>
          </div>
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
      )}
    </CardContent>
  )
}
