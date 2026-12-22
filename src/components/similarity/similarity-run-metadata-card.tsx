import { MetadataRow } from '@/components/shared/metadata-row'
import { NotebookUrlLink } from '@/components/shared/notebook-url-link'
import { SectionHeader } from '@/components/shared/section-header'
import { formatGmt8Timestamp } from '@/lib/date-time'
import type { SimilarityRunDetail } from '@/server/similarity-runs-core'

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
            <NotebookUrlLink url={run.notebookUrl} />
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
