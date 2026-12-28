import { Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { NotebookUrlLink } from '@/components/shared/notebook-url-link'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { formatGmt8Timestamp } from '@/lib/date-time'
import type { LastUsedNotebooks, LatestRunNotebook } from '@/server/dashboard'

interface RunNotebookSlotProps {
  label: string
  runKind: string
  to: '/topics' | '/similarity'
  run: LatestRunNotebook | null
  emptyMessage: string
}

function RunNotebookSlot({
  label,
  runKind,
  to,
  run,
  emptyMessage,
}: RunNotebookSlotProps) {
  return (
    <section aria-label={label} className="space-y-2">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </h3>
      {run ? (
        <div className="space-y-2">
          <h4 className="break-words text-sm font-semibold text-foreground">
            {run.notebook || `${runKind} #${run.id}`}
          </h4>
          <p className="font-mono text-xs text-muted-foreground">
            {formatGmt8Timestamp(run.createdAt)}
          </p>
          <div className="text-xs">
            <NotebookUrlLink url={run.notebookUrl} />
          </div>
          <Link
            to={to}
            search={{ run: run.id }}
            className="inline-flex items-center gap-1 text-xs underline underline-offset-2"
          >
            View {runKind} #{run.id}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{emptyMessage}</p>
      )}
    </section>
  )
}

interface LastUsedNotebooksCardProps {
  lastUsedNotebooks: LastUsedNotebooks
}

/**
 * Renders the scrollable Last Used Notebooks card with fixed Topics and
 * Similarity slots showing the Notebooks behind the newest saved analysis runs.
 */
export function LastUsedNotebooksCard({
  lastUsedNotebooks,
}: LastUsedNotebooksCardProps) {
  return (
    <Card aria-label="Last Used Notebooks" className="flex flex-col min-h-0">
      <CardHeader className="shrink-0">
        <CardTitle>Last Used Notebooks</CardTitle>
        <CardDescription>
          Notebooks behind the latest saved analysis runs.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex-1 min-h-0 overflow-y-auto space-y-5">
        <RunNotebookSlot
          label="Topics"
          runKind="Topic Run"
          to="/topics"
          run={lastUsedNotebooks.topic}
          emptyMessage="No Topic Runs yet."
        />
        <RunNotebookSlot
          label="Similarity"
          runKind="Similarity Run"
          to="/similarity"
          run={lastUsedNotebooks.similarity}
          emptyMessage="No Similarity Runs yet."
        />
      </CardContent>
    </Card>
  )
}
