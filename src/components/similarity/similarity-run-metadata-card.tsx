import type { ReactNode } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatGmt8Timestamp } from '@/lib/date-time'
import { cn } from '@/lib/utils'
import type { SimilarityRunDetail } from '@/server/similarity-runs-core'

function MetadataItem({
  label,
  value,
}: {
  label: string
  value: ReactNode
}) {
  return (
    <div className="space-y-1">
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="text-sm font-medium">{value}</dd>
    </div>
  )
}

interface SimilarityRunMetadataCardProps {
  run: SimilarityRunDetail
  /** Whether to hide the CardHeader (title) */
  hideHeader?: boolean
}

export function SimilarityRunMetadataCard({
  run,
  hideHeader = false,
}: SimilarityRunMetadataCardProps) {
  return (
    <Card
      role="region"
      aria-label="Similarity Run metadata"
      className="border-0 shadow-none rounded-none"
    >
      {!hideHeader && (
        <CardHeader className="border-b border-border">
          <CardTitle>Similarity Run #{run.id}</CardTitle>
        </CardHeader>
      )}

      <CardContent className={cn('space-y-6 pt-5', hideHeader && 'p-4')}>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <MetadataItem
            label="Created"
            value={formatGmt8Timestamp(run.createdAt)}
          />
          <MetadataItem label="Notebook" value={run.notebook} />
          <MetadataItem
            label="Notebook URL"
            value={
              run.notebookUrl ? (
                <a
                  href={run.notebookUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2 break-all"
                >
                  {run.notebookUrl}
                </a>
              ) : (
                'No URL'
              )
            }
          />
          <MetadataItem label="Method" value={run.method} />
          <MetadataItem label="Title language" value={run.titleLanguage} />
          <MetadataItem label="K" value={String(run.kTop)} />
          <div className="space-y-1">
            <dt className="sr-only">Topic Run</dt>
            <dd>
              <a
                href={`/topics?run=${run.topicRunId}`}
                target="_blank"
                rel="noreferrer"
                className="text-sm font-medium underline underline-offset-2"
              >
                Topic Run {run.topicRunId}
              </a>
            </dd>
          </div>
          <MetadataItem label="Saran" value={String(run.topicRunSaranCount)} />
          <MetadataItem label="Topics" value={String(run.topicRunNumTopics)} />
        </dl>
      </CardContent>
    </Card>
  )
}
