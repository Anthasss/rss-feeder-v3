import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  buildSaranPageExportUrl,
  type SaranFilterState,
} from './saran-filters'

interface SaranHeaderProps {
  totalCount: number
  isLoading: boolean
  exportFilters: SaranFilterState
}

/**
 * Page header displaying Saran summary count, loading indicator, and scoped export links.
 */
export function SaranHeader({
  totalCount,
  isLoading,
  exportFilters,
}: SaranHeaderProps) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Saran</h1>
        <p className="text-sm text-muted-foreground">
          Browse generated citizen-style Saran, underlying problems, and
          verbatim quotes.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2.5 text-sm text-muted-foreground">
        <span>{totalCount} Saran recorded</span>
        {isLoading && (
          <span className="font-mono text-xs text-primary">Loading...</span>
        )}
        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="sm" asChild>
            <a
              href={buildSaranPageExportUrl('csv', exportFilters)}
              download="saran-dataset.csv"
            >
              <Download />
              Export CSV
            </a>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <a
              href={buildSaranPageExportUrl('jsonl', exportFilters)}
              download="saran-dataset.jsonl"
            >
              <Download />
              Export JSONL
            </a>
          </Button>
        </div>
      </div>
    </div>
  )
}
