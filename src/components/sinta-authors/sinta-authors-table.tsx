import { PaginationFooter } from '@/components/pagination-footer'
import { CardContent } from '@/components/ui/card'
import type { ListSintaAuthorsResult } from '@/server/sinta-authors-core'

export interface SintaAuthorRow {
  id: number
  name: string
  department: string
  sintaId: number
}

interface SintaAuthorsTableProps {
  authors: ListSintaAuthorsResult
  isLoading: boolean
  onRowClick: (author: SintaAuthorRow) => void
  onPageChange: (page: number) => void
}

/**
 * SINTA Authors table with loading/empty states and server-side pagination.
 */
export function SintaAuthorsTable({
  authors,
  isLoading,
  onRowClick,
  onPageChange,
}: SintaAuthorsTableProps) {
  return (
    <CardContent className="p-0">
      {isLoading && authors.items.length === 0 ? (
        <div className="p-6 text-sm text-muted-foreground">
          Loading authors...
        </div>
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
                  <th className="px-4 py-3 cursor-pointer">Name</th>
                  <th className="px-4 py-3 cursor-pointer">Department</th>
                  <th className="px-4 py-3 cursor-pointer">SINTA ID</th>
                </tr>
              </thead>
              <tbody>
                {authors.items.map((author) => (
                  <tr
                    key={author.sintaId}
                    className="border-b border-border last:border-b-0 hover:bg-muted/30 cursor-pointer"
                    onClick={() =>
                      onRowClick({
                        id: author.id,
                        name: author.name,
                        department: author.department,
                        sintaId: author.sintaId,
                      })
                    }
                  >
                    <td className="px-4 py-3 font-medium text-foreground">
                      {author.name}
                    </td>
                    <td className="px-4 py-3">{author.department}</td>
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground whitespace-nowrap">
                      {author.sintaId}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {authors.totalPages > 1 && (
            <PaginationFooter
              page={authors.page}
              pageSize={authors.pageSize}
              totalCount={authors.totalCount}
              totalPages={authors.totalPages}
              isLoading={isLoading}
              onPageChange={onPageChange}
            />
          )}
        </>
      )}
    </CardContent>
  )
}
