import type * as React from 'react'
import { CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export interface DataTableColumn {
  label: string
  className?: string
  header?: React.ReactNode
}

interface DataTableShellProps {
  isEmpty: boolean
  emptyMessage: string
  columns: readonly DataTableColumn[]
  children: React.ReactNode
}

/**
 * Shared CardContent wrapper rendering either an empty-state message or a responsive data table.
 */
export function DataTableShell({
  isEmpty,
  emptyMessage,
  columns,
  children,
}: DataTableShellProps) {
  return (
    <CardContent className="p-0">
      {isEmpty ? (
        <div className="p-6 text-sm text-muted-foreground">{emptyMessage}</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
                {columns.map((column) => (
                  <th
                    key={column.label}
                    className={cn('px-4 py-3 font-medium', column.className)}
                  >
                    {column.header ?? column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>{children}</tbody>
          </table>
        </div>
      )}
    </CardContent>
  )
}
