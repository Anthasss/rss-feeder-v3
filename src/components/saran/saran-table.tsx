import type * as React from 'react'
import { ExternalLink, Trash2 } from 'lucide-react'
import {
  DataTableShell,
  type DataTableColumn,
} from '@/components/data-table-shell'
import { PaginationFooter } from '@/components/pagination-footer'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { formatGmt8Timestamp } from '@/lib/date-time'
import type { ListSaranResult, ManualSaranRecord } from '@/server/saran-core'

const GENERATED_SARAN_COLUMNS: readonly DataTableColumn[] = [
  { label: 'Saran' },
  { label: 'Masalah' },
  { label: 'Bukti Kutipan' },
  { label: 'Persona' },
  { label: 'Feed' },
]

interface SaranTableProps {
  saranData: ListSaranResult
  isLoading: boolean
  isDeleting: boolean
  selectedIds: ReadonlySet<number>
  onSelectedIdsChange: (ids: Set<number>) => void
  onClearSelection: () => void
  onDeleteSelected: () => void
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

type CheckboxChecked = React.ComponentProps<typeof Checkbox>['checked']

/**
 * Returns the next selection set with `ids` added when checked, removed
 * otherwise.
 */
function updateSelection(
  selectedIds: ReadonlySet<number>,
  ids: Iterable<number>,
  checked: CheckboxChecked,
): Set<number> {
  const next = new Set(selectedIds)
  if (checked === true) {
    for (const id of ids) next.add(id)
  } else {
    for (const id of ids) next.delete(id)
  }
  return next
}

/**
 * Saran table for either scope, with empty state, server-side pagination
 * footer, a per-row Delete action, and page-scoped row selection in the manual
 * scope.
 */
export function SaranTable({
  saranData,
  isLoading,
  isDeleting,
  selectedIds,
  onSelectedIdsChange,
  onClearSelection,
  onDeleteSelected,
  onPageChange,
  onDeleteSaran,
}: SaranTableProps) {
  const isManual = saranData.scope === 'manual'
  const manualItems = saranData.scope === 'manual' ? saranData.items : []
  const selectedOnPageCount = manualItems.filter((item) =>
    selectedIds.has(item.id),
  ).length
  const allOnPageSelected =
    manualItems.length > 0 && selectedOnPageCount === manualItems.length
  const someOnPageSelected = selectedOnPageCount > 0 && !allOnPageSelected

  function handleSelectAllChange(
    checked: CheckboxChecked,
  ) {
    onSelectedIdsChange(
      updateSelection(
        selectedIds,
        manualItems.map((item) => item.id),
        checked,
      ),
    )
  }

  const manualColumns: readonly DataTableColumn[] = [
    {
      label: 'Select',
      className: 'w-12',
      header: (
        <Checkbox
          aria-label="Select all Saran on this page"
          aria-busy={isDeleting}
          checked={
            allOnPageSelected
              ? true
              : someOnPageSelected
                ? 'indeterminate'
                : false
          }
          disabled={isDeleting || manualItems.length === 0}
          onCheckedChange={handleSelectAllChange}
        />
      ),
    },
    { label: 'Saran' },
    { label: 'Created' },
    { label: 'Actions' },
  ]

  function handleCheckedChange(
    id: number,
    checked: CheckboxChecked,
  ) {
    onSelectedIdsChange(updateSelection(selectedIds, [id], checked))
  }

  const rows: SaranRowModel[] =
    saranData.scope === 'manual'
      ? saranData.items.map((item) => ({
          id: item.id,
          cells: (
            <>
              <td className="px-4 py-3">
                <Checkbox
                  aria-label={`Select Saran: ${item.saran}`}
                  aria-busy={isDeleting}
                  checked={selectedIds.has(item.id)}
                  disabled={isDeleting}
                  onCheckedChange={(checked) =>
                    handleCheckedChange(item.id, checked)
                  }
                />
              </td>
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
      {isManual && selectedIds.size > 0 && (
        <div
          role="toolbar"
          aria-label="Saran selection actions"
          aria-busy={isDeleting}
          className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3"
        >
          <p className="text-sm font-medium text-foreground">
            {selectedIds.size} selected
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isDeleting}
              onClick={onClearSelection}
            >
              Clear
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isDeleting}
              onClick={onDeleteSelected}
            >
              Delete selected
            </Button>
          </div>
        </div>
      )}
      <DataTableShell
        isEmpty={saranData.items.length === 0}
        emptyMessage={
          isManual
            ? 'No manual Saran records found.'
            : 'No Saran records found.'
        }
        columns={isManual ? manualColumns : GENERATED_SARAN_COLUMNS}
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
