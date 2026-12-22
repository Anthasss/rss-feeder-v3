import { MetadataRow } from '@/components/shared/metadata-row'
import { NotebookUrlLink } from '@/components/shared/notebook-url-link'
import { SectionHeader } from '@/components/shared/section-header'
import { TopicCoherenceChart } from '@/components/topics/topic-coherence-chart'
import { formatGmt8Timestamp } from '@/lib/date-time'
import type { TopicRunDetail } from '@/server/topic-runs-core'

const HYPERPARAMETER_LABELS: Record<string, string> = {
  jumlah_topik: 'Jumlah Topik',
  alpha: 'Alpha',
  beta: 'Beta',
  n_top_words: 'Top Words',
  n_iter: 'Iterations',
  ukuran_populasi: 'Population Size',
  probabilitas_crossover: 'Crossover Probability',
  probabilitas_mutasi: 'Mutation Probability',
  max_generasi: 'Max Generations',
  patience: 'Patience',
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function HyperparameterValue({ value }: { value: unknown }) {
  if (isPlainObject(value)) {
    return (
      <dl className="space-y-1">
        {Object.entries(value).map(([key, nested]) => (
          <div key={key} className="flex flex-wrap items-baseline gap-x-2">
            <dt className="text-xs text-muted-foreground">{key}</dt>
            <dd>
              <HyperparameterValue value={nested} />
            </dd>
          </div>
        ))}
      </dl>
    )
  }

  if (typeof value === 'string') {
    return <span className="text-sm">{value}</span>
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return <span className="font-mono text-sm">{String(value)}</span>
  }

  return (
    <pre className="overflow-x-auto bg-secondary/40 p-2 font-mono text-xs">
      {JSON.stringify(value, null, 2)}
    </pre>
  )
}

interface TopicRunMetadataCardProps {
  run: TopicRunDetail
}

export function TopicRunMetadataCard({ run }: TopicRunMetadataCardProps) {
  const hyperparameters = run.hyperparameters
  const isHyperparametersObject = isPlainObject(hyperparameters)
  const hyperparameterEntries = isHyperparametersObject
    ? Object.entries(hyperparameters)
    : []

  return (
    <div
      role="region"
      aria-label="Topic Run metadata"
      className="divide-y divide-border"
    >
      <section
        aria-labelledby="topic-run-notebook-name"
        className="space-y-3 p-4"
      >
        <SectionHeader id="topic-run-notebook-name">
          {run.notebook || `Topic Run #${run.id}`}
        </SectionHeader>
        <dl className="space-y-2">
          <MetadataRow label="Created">
            {formatGmt8Timestamp(run.createdAt)}
          </MetadataRow>
          <MetadataRow label="URL">
            <NotebookUrlLink url={run.notebookUrl} />
          </MetadataRow>
          <MetadataRow label="Saran">{String(run.saranCount)}</MetadataRow>
          <MetadataRow label="Topics">{String(run.numTopics)}</MetadataRow>
          <MetadataRow label="Top words">
            {String(run.nTopWords)}
          </MetadataRow>
          <MetadataRow label="LLM model">{run.llmModel}</MetadataRow>
        </dl>
      </section>

      <section
        aria-labelledby="topic-run-coherence"
        className="space-y-3 p-4"
      >
        <SectionHeader id="topic-run-coherence">
          Topic Coherence (CV)
        </SectionHeader>
        <TopicCoherenceChart topics={run.topics} />
      </section>

      <section
        aria-labelledby="topic-run-hyperparameters"
        className="space-y-3 p-4"
      >
        <SectionHeader id="topic-run-hyperparameters">
          Hyperparameters
        </SectionHeader>

        {!isHyperparametersObject ? (
          <pre className="overflow-x-auto bg-secondary/40 p-3 font-mono text-xs">
            {JSON.stringify(hyperparameters, null, 2)}
          </pre>
        ) : hyperparameterEntries.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No hyperparameters recorded.
          </p>
        ) : (
          <dl className="grid gap-3 sm:grid-cols-2">
            {hyperparameterEntries.map(([key, value]) => (
              <div key={key} className="space-y-1 border border-border p-3">
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                  {HYPERPARAMETER_LABELS[key] ?? key}
                </dt>
                <dd>
                  <HyperparameterValue value={value} />
                </dd>
              </div>
            ))}
          </dl>
        )}
      </section>
    </div>
  )
}
