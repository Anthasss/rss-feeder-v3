import type { ReactNode } from 'react'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { formatGmt8Timestamp } from '@/lib/date-time'
import { cn } from '@/lib/utils'
import type { SimilarityRunDetail } from '@/server/similarity-runs-core'

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function JsonValueView({ value }: { value: unknown }) {
  if (isPlainObject(value)) {
    return (
      <dl className="space-y-1">
        {Object.entries(value).map(([key, nested]) => (
          <div key={key} className="flex flex-wrap items-baseline gap-x-2">
            <dt className="text-xs text-muted-foreground">{key}</dt>
            <dd>
              <JsonValueView value={nested} />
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
  const params = run.params
  const isParamsObject = isPlainObject(params)
  const paramEntries = isParamsObject ? Object.entries(params) : []

  const metrics = run.metrics
  const isMetricsObject = isPlainObject(metrics)
  const metricEntries = isMetricsObject ? Object.entries(metrics) : []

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
          <MetadataItem label="Version" value={run.notebookVersion} />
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
          <MetadataItem label="Topic Run" value={String(run.topicRunId)} />
          <MetadataItem label="Saran" value={String(run.topicRunSaranCount)} />
          <MetadataItem label="Topics" value={String(run.topicRunNumTopics)} />
          {run.configHash && (
            <MetadataItem label="Config hash" value={run.configHash} />
          )}
          {run.notes && <MetadataItem label="Notes" value={run.notes} />}
        </dl>

        <section
          aria-labelledby="similarity-run-params"
          className="space-y-3 border-t border-border pt-4"
        >
          <h2 id="similarity-run-params" className="text-sm font-semibold">
            Parameters
          </h2>
          {!isParamsObject ? (
            <pre className="overflow-x-auto bg-secondary/40 p-3 font-mono text-xs">
              {JSON.stringify(params, null, 2)}
            </pre>
          ) : paramEntries.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No parameters recorded.
            </p>
          ) : (
            <dl className="grid gap-3 sm:grid-cols-2">
              {paramEntries.map(([key, value]) => (
                <div key={key} className="space-y-1 border border-border p-3">
                  <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                    {key}
                  </dt>
                  <dd>
                    <JsonValueView value={value} />
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </section>

        <section
          aria-labelledby="similarity-run-metrics"
          className="space-y-3 border-t border-border pt-4"
        >
          <h2 id="similarity-run-metrics" className="text-sm font-semibold">
            Metrics
          </h2>
          {!isMetricsObject ? (
            <pre className="overflow-x-auto bg-secondary/40 p-3 font-mono text-xs">
              {JSON.stringify(metrics, null, 2)}
            </pre>
          ) : metricEntries.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No metrics recorded.
            </p>
          ) : (
            <dl className="grid gap-3 sm:grid-cols-2">
              {metricEntries.map(([key, value]) => (
                <div key={key} className="space-y-1 border border-border p-3">
                  <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                    {key}
                  </dt>
                  <dd>
                    <JsonValueView value={value} />
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </section>

        <section
          aria-labelledby="similarity-run-priors"
          className="space-y-3 border-t border-border pt-4"
        >
          <h2 id="similarity-run-priors" className="text-sm font-semibold">
            Topic Priors
          </h2>
          {run.topicPriors.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No topic priors recorded.
            </p>
          ) : (
            <dl className="grid gap-3 sm:grid-cols-2">
              {run.topicPriors.map((entry, index) => (
                <div
                  key={index}
                  className="space-y-1 border border-border p-3"
                >
                  <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                    Topic {entry.topicId}
                  </dt>
                  <dd className="font-mono text-sm">{entry.prior}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>
      </CardContent>
    </Card>
  )
}