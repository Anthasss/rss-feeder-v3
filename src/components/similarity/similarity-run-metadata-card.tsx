import type { ReactNode } from 'react'
import { ExternalLink } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { formatGmt8Timestamp } from '@/lib/date-time'
import type { SimilarityRunDetail } from '@/server/similarity-runs-core'

function MetadataRow({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="text-sm font-medium">{children}</dd>
    </div>
  )
}

function SectionHeader({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id}>
      <Badge>{children}</Badge>
    </h2>
  )
}

interface SimilarityRunMetadataCardProps {
  run: SimilarityRunDetail
}

export function SimilarityRunMetadataCard({
  run,
}: SimilarityRunMetadataCardProps) {
  return (
    <div
      role="region"
      aria-label="Similarity Run metadata"
      className="divide-y divide-border"
    >
      <section
        aria-labelledby="similarity-notebook-name"
        className="space-y-3 p-4"
      >
        <SectionHeader id="similarity-notebook-name">
          {run.notebook}
        </SectionHeader>
        <dl className="space-y-2">
          <MetadataRow label="Created">
            {formatGmt8Timestamp(run.createdAt)}
          </MetadataRow>
          <MetadataRow label="URL">
            {run.notebookUrl ? (
              <a
                href={run.notebookUrl}
                target="_blank"
                rel="noreferrer"
                className="break-all underline underline-offset-2"
              >
                {run.notebookUrl}
                <ExternalLink
                  className="ml-1 inline-block h-3.5 w-3.5"
                  aria-hidden="true"
                />
                <span className="sr-only"> (opens in new tab)</span>
              </a>
            ) : (
              'No URL'
            )}
          </MetadataRow>
        </dl>
      </section>

      <section
        aria-labelledby="similarity-run-parameters"
        className="space-y-3 p-4"
      >
        <SectionHeader id="similarity-run-parameters">Parameters</SectionHeader>
        <dl className="space-y-2">
          <MetadataRow label="Method">{run.method}</MetadataRow>
          <MetadataRow label="Language">{run.titleLanguage}</MetadataRow>
          <MetadataRow label="K">{String(run.kTop)}</MetadataRow>
        </dl>
      </section>

      <section
        aria-labelledby="similarity-run-topic-run"
        className="space-y-3 p-4"
      >
        <SectionHeader id="similarity-run-topic-run">Topic Run</SectionHeader>
        <dl className="space-y-2">
          <MetadataRow label="Topic run">
            <a
              href={`/topics?run=${run.topicRunId}`}
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-2"
            >
              Topic Run {run.topicRunId}
            </a>
          </MetadataRow>
          <MetadataRow label="Saran">
            {String(run.topicRunSaranCount)}
          </MetadataRow>
          <MetadataRow label="Topics">
            {String(run.topicRunNumTopics)}
          </MetadataRow>
        </dl>
      </section>
    </div>
  )
}
