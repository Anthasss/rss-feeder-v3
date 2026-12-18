import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { TopicCoherenceChart } from '@/components/topics/topic-coherence-chart'
import { formatGmt8Timestamp } from '@/lib/date-time'
import { cn } from '@/lib/utils'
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

function MetadataItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="text-sm font-medium">{value}</dd>
    </div>
  )
}

interface TopicRunMetadataCardProps {
  run: TopicRunDetail
  /** Whether to hide the CardHeader (title) */
  hideHeader?: boolean
}

export function TopicRunMetadataCard({ run, hideHeader = false }: TopicRunMetadataCardProps) {
  const hyperparameters = run.hyperparameters
  const isHyperparametersObject = isPlainObject(hyperparameters)
  const hyperparameterEntries = isHyperparametersObject
    ? Object.entries(hyperparameters)
    : []

  return (
    <Card role="region" aria-label="Topic Run metadata" className={hideHeader ? "border-0 shadow-none rounded-none" : undefined}>
      {!hideHeader && (
        <CardHeader className="border-b border-border">
          <CardTitle>Topic Run #{run.id}</CardTitle>
        </CardHeader>
      )}

      <CardContent className={cn("space-y-6 pt-5", hideHeader && "p-4")}>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <MetadataItem
            label="Created"
            value={formatGmt8Timestamp(run.createdAt)}
          />
          <MetadataItem label="Saran" value={String(run.saranCount)} />
          <MetadataItem label="Topics" value={String(run.numTopics)} />
          <MetadataItem label="Top words" value={String(run.nTopWords)} />
          <MetadataItem label="LLM model" value={run.llmModel} />
        </dl>

        <TopicCoherenceChart topics={run.topics} />

        <section
          aria-labelledby="topic-run-hyperparameters"
          className="space-y-3 border-t border-border pt-4"
        >
          <h2
            id="topic-run-hyperparameters"
            className="text-sm font-semibold"
          >
            Hyperparameters
          </h2>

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
      </CardContent>
    </Card>
  )
}