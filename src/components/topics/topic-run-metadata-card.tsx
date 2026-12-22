import type { ReactNode } from 'react'
import { ExternalLink } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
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
        <section
          aria-labelledby="topic-run-notebook-name"
          className="space-y-3"
        >
          <SectionHeader id="topic-run-notebook-name">
            {run.notebook || `Topic Run #${run.id}`}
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
            <MetadataRow label="Saran">{String(run.saranCount)}</MetadataRow>
            <MetadataRow label="Topics">{String(run.numTopics)}</MetadataRow>
            <MetadataRow label="Top words">
              {String(run.nTopWords)}
            </MetadataRow>
            <MetadataRow label="LLM model">{run.llmModel}</MetadataRow>
          </dl>
        </section>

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
