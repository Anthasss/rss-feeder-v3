import { ExternalLink } from 'lucide-react'
import {
  DataTableShell,
  type DataTableColumn,
} from '@/components/data-table-shell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CardFooter } from '@/components/ui/card'
import type { ListSaranResult } from '@/server/saran-core'

const SARAN_TABLE_COLUMNS: readonly DataTableColumn[] = [
  { label: 'Saran' },
  { label: 'Masalah' },
  { label: 'Bukti Kutipan' },
  { label: 'Persona' },
  { label: 'Feed' },
]

interface SaranTableProps {
  saranData: ListSaranResult
  isLoading: boolean
  onPageChange: (page: number) => void
}

/**
 * Read-only 5-column Saran data table with empty state and server-side pagination footer.
 */
export function SaranTable({
  saranData,
  isLoading,
  onPageChange,
}: SaranTableProps) {
  const rangeStart =
    saranData.totalCount === 0
      ? 0
      : (saranData.page - 1) * saranData.pageSize + 1
  const rangeEnd = Math.min(
    saranData.page * saranData.pageSize,
    saranData.totalCount,
  )

  return (
    <>
      <DataTableShell
        isEmpty={saranData.items.length === 0}
        emptyMessage="No Saran records found."
        columns={SARAN_TABLE_COLUMNS}
      >
        {saranData.items.map((item) => (
          <tr
            key={item.id}
            className="border-b border-border align-top last:border-b-0 hover:bg-muted/30"
          >
            <td className="min-w-[16rem] whitespace-normal break-words px-4 py-3 text-foreground">
              {item.saran}
            </td>
            <td className="min-w-[14rem] whitespace-normal break-words px-4 py-3 text-foreground">
              {item.masalah}
            </td>
            <td className="min-w-[14rem] whitespace-normal break-words px-4 py-3 text-muted-foreground italic">
              {item.articleUrl ? (
                <a
                  href={item.articleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-start gap-1 text-primary underline-offset-4 hover:underline"
                >
                  <span>{item.buktiKutipan}</span>
                  <ExternalLink
                    className="mt-0.5 h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                </a>
              ) : (
                <span>{item.buktiKutipan}</span>
              )}
            </td>
            <td className="px-4 py-3">
              <Badge variant="outline" className="whitespace-normal">
                {item.persona}
              </Badge>
            </td>
            <td className="px-4 py-3 font-medium text-foreground">
              {item.feedTitle}
            </td>
          </tr>
        ))}
      </DataTableShell>
      {saranData.totalPages > 0 && (
        <CardFooter className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
          <div className="text-xs text-muted-foreground">
            Showing {rangeStart}–{rangeEnd} of {saranData.totalCount} · Page{' '}
            {saranData.page} of {saranData.totalPages}
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isLoading || saranData.page <= 1}
              onClick={() => onPageChange(saranData.page - 1)}
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isLoading || saranData.page >= saranData.totalPages}
              onClick={() => onPageChange(saranData.page + 1)}
            >
              Next
            </Button>
          </div>
        </CardFooter>
      )}
    </>
  )
}
