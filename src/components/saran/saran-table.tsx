import type * as React from 'react'
import { ExternalLink, Trash2 } from 'lucide-react'
import {
  DataTableShell,
  type DataTableColumn,
} from '@/components/data-table-shell'
import { PaginationFooter } from '@/components/pagination-footer'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatGmt8Timestamp } from '@/lib/date-time'
import type { ListSaranResult, ManualSaranRecord } from '@/server/saran-core'

const GENERATED_SARAN_COLUMNS: readonly DataTableColumn[] = [
  { label: 'Saran' },
  { label: 'Masalah' },
  { label: 'Bukti Kutipan' },
  { label: 'Persona' },
  { label: 'Feed' },
]

const MANUAL_SARAN_COLUMNS: readonly DataTableColumn[] = [
  { label: 'Saran' },
  { label: 'Created' },
  { label: 'Actions' },
]

interface SaranTableProps {
  saranData: ListSaranResult
  isLoading: boolean
  isDeleting: boolean
  onPageChange: (page: number) => void
  onDeleteSaran: (item: ManualSaranRecord) => void
}

function SaranTextCell({ text }: { text: string }) {
  return (
    <td className="min-w-[16rem] whitespace-normal break-words px-4 py-3 text-foreground">
      {text}
    </td>
  )
}

interface SaranRowModel {
  id: number
  cells: React.ReactNode
}

/**
 * Saran table for either scope, with empty state, server-side pagination
 * footer, and a per-row Delete action in the manual scope.
 */
export function SaranTable({
  saranData,
  isLoading,
  isDeleting,
  onPageChange,
  onDeleteSaran,
}: SaranTableProps) {
  const isManual = saranData.scope === 'manual'

  const rows: SaranRowModel[] =
    saranData.scope === 'manual'
      ? saranData.items.map((item) => ({
          id: item.id,
          cells: (
            <>
              <SaranTextCell text={item.saran} />
              <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-muted-foreground">
                {formatGmt8Timestamp(item.createdAt)}
              </td>
              <td className="px-4 py-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={`Delete Saran: ${item.saran}`}
                  aria-busy={isDeleting}
                  className="hover:border-destructive hover:text-destructive"
                  disabled={isDeleting}
                  onClick={() => onDeleteSaran(item)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </Button>
              </td>
            </>
          ),
        }))
      : saranData.items.map((item) => ({
          id: item.id,
          cells: (
            <>
              <SaranTextCell text={item.saran} />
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
            </>
          ),
        }))

  return (
    <>
      <DataTableShell
        isEmpty={saranData.items.length === 0}
        emptyMessage={
          isManual
            ? 'No manual Saran records found.'
            : 'No Saran records found.'
        }
        columns={isManual ? MANUAL_SARAN_COLUMNS : GENERATED_SARAN_COLUMNS}
      >
        {rows.map((row) => (
          <tr
            key={row.id}
            className="border-b border-border align-top last:border-b-0 hover:bg-muted/30"
          >
            {row.cells}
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
