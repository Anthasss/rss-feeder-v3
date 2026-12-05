import { Download, Sparkles } from 'lucide-react'
import { useSaranBatch } from '@/components/saran-batch-provider'
import { Button } from '@/components/ui/button'
import { buildSaranExportUrl, type ArticleFilterState } from './article-helpers'

interface ArticleHeaderProps {
  feedCount: number
  totalCount: number
  isLoading: boolean
  filters: ArticleFilterState
  saranPacingMs?: number
}

/**
 * Top header bar for the Articles page showing matched counts, filtered Saran
 * export links, and the batch Saran generation trigger.
 */
export function ArticleHeader({
  feedCount,
  totalCount,
  isLoading,
  filters,
  saranPacingMs,
}: ArticleHeaderProps) {
  const { isRunning: isBatchGeneratingSaran, startBatchGeneration } =
    useSaranBatch()

  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Articles</h1>
        <p className="text-sm text-muted-foreground">
          Search, filter, and inspect collected Articles from {feedCount}{' '}
          {feedCount === 1 ? 'Feed' : 'Feeds'}.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2.5 text-sm text-muted-foreground">
        <span>
          {totalCount} {totalCount === 1 ? 'Article' : 'Articles'} matched
        </span>
        {isLoading && (
          <span className="font-mono text-xs text-primary">Loading...</span>
        )}
        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="sm" asChild>
            <a
              href={buildSaranExportUrl('csv', filters)}
              download="saran-dataset.csv"
            >
              <Download />
              Export CSV
            </a>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <a
              href={buildSaranExportUrl('jsonl', filters)}
              download="saran-dataset.jsonl"
            >
              <Download />
              Export JSONL
            </a>
          </Button>
        </div>
        <Button
          type="button"
          variant="default"
          size="sm"
          disabled={isBatchGeneratingSaran}
          onClick={() =>
            void startBatchGeneration(
              saranPacingMs !== undefined
                ? { pacingMs: saranPacingMs }
                : undefined,
            )
          }
        >
          <Sparkles
            className={`h-3.5 w-3.5 ${isBatchGeneratingSaran ? 'animate-pulse' : ''}`}
          />
          {isBatchGeneratingSaran ? 'Generating Saran...' : 'Generate Saran'}
        </Button>
      </div>
    </div>
  )
}
