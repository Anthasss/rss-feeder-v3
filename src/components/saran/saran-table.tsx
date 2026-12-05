import { ExternalLink } from 'lucide-react'
import {
  DataTableShell,
  type DataTableColumn,
} from '@/components/data-table-shell'
import { PaginationFooter } from '@/components/pagination-footer'
import { Badge } from '@/components/ui/badge'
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
  return (
    <>
      <DataTableShell
        isEmpty={saranData.items.length === 0}
        emptyMessage="No Saran records found."
        columns={SARAN_TABLE_COLUMNS}
      >
        {saranData.items.map((saran) => (
          <tr
            key={saran.id}
            className="border-b border-border align-top last:border-b-0 hover:bg-muted/30"
          >
            <td className="min-w-[16rem] whitespace-normal break-words px-4 py-3 text-foreground">
              {saran.saran}
            </td>
            <td className="min-w-[14rem] whitespace-normal break-words px-4 py-3 text-foreground">
              {saran.masalah}
            </td>
            <td className="min-w-[14rem] whitespace-normal break-words px-4 py-3 text-muted-foreground italic">
              {saran.articleUrl ? (
                <a
                  href={saran.articleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-start gap-1 text-primary underline-offset-4 hover:underline"
                >
                  <span>{saran.buktiKutipan}</span>
                  <ExternalLink
                    className="mt-0.5 h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                </a>
              ) : (
                <span>{saran.buktiKutipan}</span>
              )}
            </td>
            <td className="px-4 py-3">
              <Badge variant="outline" className="whitespace-normal">
                {saran.persona}
              </Badge>
            </td>
            <td className="px-4 py-3 font-medium text-foreground">
              {saran.feedTitle}
            </td>
          </tr>
        ))}
      </DataTableShell>
      <PaginationFooter
        page={saranData.page}
        pageSize={saranData.pageSize}
        totalCount={saranData.totalCount}
        totalPages={saranData.totalPages}
        isLoading={isLoading}
        onPageChange={onPageChange}
      />
    </>
  )
}
