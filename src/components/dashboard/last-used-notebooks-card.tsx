import { Link } from '@tanstack/react-router'
import { ArrowRight, ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { formatGmt8Timestamp } from '@/lib/date-time'
import type { LastUsedNotebooks, LatestRunNotebook } from '@/server/dashboard'

type RunNotebookSource = 'topic' | 'similarity'

interface RunNotebookSourceConfig {
  label: string
  runKind: string
  to: '/topics' | '/similarity'
  emptyMessage: string
}

const RUN_NOTEBOOK_SOURCES: Record<RunNotebookSource, RunNotebookSourceConfig> =
  {
    topic: {
      label: 'Topics',
      runKind: 'Topic Run',
      to: '/topics',
      emptyMessage: 'No Topic Runs yet.',
    },
    similarity: {
      label: 'Similarity',
      runKind: 'Similarity Run',
      to: '/similarity',
      emptyMessage: 'No Similarity Runs yet.',
    },
  }

interface RunNotebookSlotProps {
  source: RunNotebookSource
  run: LatestRunNotebook | null
}

function RunNotebookSlot({ source, run }: RunNotebookSlotProps) {
  const { label, runKind, to, emptyMessage } = RUN_NOTEBOOK_SOURCES[source]
  const displayName = run ? run.notebook || `${runKind} #${run.id}` : ''

  return (
    <section
      aria-label={label}
      className="flex min-h-0 min-w-0 flex-col justify-between gap-2 border border-border bg-background p-3"
    >
      <div className="min-w-0 space-y-2">
        <h3 className="text-xs font-semibold text-muted-foreground">{label}</h3>
        {run ? (
          <>
            <div className="flex min-w-0 items-center gap-2">
              <h4
                title={displayName}
                className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground"
              >
                {displayName}
              </h4>
              {run.notebookUrl ? (
                <Button
                  asChild
                  variant="outline"
                  size="icon"
                  className="h-8 w-8 shrink-0"
                >
                  <a
                    href={run.notebookUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Open ${displayName} notebook in new tab`}
                    title="Open notebook in new tab"
                  >
                    <ExternalLink aria-hidden="true" />
                    <span className="sr-only"> (opens in new tab)</span>
                  </a>
                </Button>
              ) : (
                <span className="shrink-0 text-xs text-muted-foreground">
                  No URL
                </span>
              )}
            </div>
            <p className="font-mono text-xs text-muted-foreground">
              {formatGmt8Timestamp(run.createdAt)}
            </p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">{emptyMessage}</p>
        )}
      </div>
      {run && (
        <Link
          to={to}
          search={{ run: run.id }}
          className="inline-flex items-center gap-1 text-xs underline underline-offset-2"
        >
          View {runKind} #{run.id}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      )}
    </section>
  )
}

interface LastUsedNotebooksCardProps {
  lastUsedNotebooks: LastUsedNotebooks
}

/**
 * Renders the Last Used Notebooks card with fixed Topics and Similarity panels
 * showing the Notebooks behind the newest saved analysis runs.
 */
export function LastUsedNotebooksCard({
  lastUsedNotebooks,
}: LastUsedNotebooksCardProps) {
  return (
    <Card aria-label="Last Used Notebooks" className="flex min-h-0 flex-col">
      <CardHeader className="shrink-0">
        <CardTitle>Last Used Notebooks</CardTitle>
      </CardHeader>
      <CardContent className="grid min-h-0 flex-1 grid-rows-2 gap-3">
        <RunNotebookSlot source="topic" run={lastUsedNotebooks.topic} />
        <RunNotebookSlot source="similarity" run={lastUsedNotebooks.similarity} />
      </CardContent>
    </Card>
  )
}
