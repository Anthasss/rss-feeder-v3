import { Sparkles } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { useSaranBatch } from '@/components/saran-batch-provider'
import { Button } from '@/components/ui/button'

interface ArticleHeaderProps {
  feedCount: number
  totalCount: number
  isLoading: boolean
  saranPacingMs?: number
}

/**
 * Top header bar for the Articles page showing matched counts and the batch
 * Saran generation trigger.
 */
export function ArticleHeader({
  feedCount,
  totalCount,
  isLoading,
  saranPacingMs,
}: ArticleHeaderProps) {
  const { isRunning: isBatchGeneratingSaran, startBatchGeneration } =
    useSaranBatch()

  return (
    <PageHeader
      title="Articles"
      description={
        <>
          Search, filter, and inspect collected Articles from {feedCount}{' '}
          {feedCount === 1 ? 'Feed' : 'Feeds'}.
        </>
      }
    >
      <span>
        {totalCount} {totalCount === 1 ? 'Article' : 'Articles'} matched
      </span>
      {isLoading && (
        <span className="font-mono text-xs text-primary">Loading...</span>
      )}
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
    </PageHeader>
  )
}
