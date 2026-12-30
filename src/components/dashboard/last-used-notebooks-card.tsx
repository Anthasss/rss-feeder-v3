import { useRef } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowRight, Bell } from 'lucide-react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { formatDaysAgo, formatGmt8Timestamp } from '@/lib/date-time'
import type {
  DashboardData,
  LastUsedNotebooks,
  LatestRunNotebook,
} from '@/server/dashboard'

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

/**
 * Shows a status-only bell at the top-right of a notebook panel. Its tooltip
 * appears only when the bell itself is hovered or keyboard-focused; clicks on
 * the bell are forwarded to the panel's notebook-URL link overlay.
 */
function RunNotebookBell({
  message,
  onActivate,
}: {
  message: string
  onActivate: () => void
}) {
  return (
    <span
      role="img"
      aria-label={message}
      tabIndex={0}
      onClick={onActivate}
      className="group/bell relative z-10 inline-flex shrink-0 cursor-default text-background"
    >
      <Bell className="h-3.5 w-3.5" aria-hidden="true" />
      <span
        role="tooltip"
        className="pointer-events-none absolute right-0 bottom-full z-50 mb-1.5 w-max max-w-[280px] whitespace-normal rounded-none border border-border bg-popover px-2 py-1 text-[11px] font-medium text-popover-foreground opacity-0 shadow-md transition-opacity group-hover/bell:opacity-100 group-focus-within/bell:opacity-100"
      >
        {message}
      </span>
    </span>
  )
}

interface RunNotebookSlotProps {
  source: RunNotebookSource
  run: LatestRunNotebook | null
  bellMessage?: string | null
}

function RunNotebookSlot({
  source,
  run,
  bellMessage,
}: RunNotebookSlotProps) {
  const { label, runKind, to, emptyMessage } = RUN_NOTEBOOK_SOURCES[source]
  const displayName = run ? run.notebook || `${runKind} #${run.id}` : ''
  const notebookLinkRef = useRef<HTMLAnchorElement>(null)

  return (
    <section
      aria-label={label}
      className="group relative flex min-h-0 min-w-0 flex-col justify-between gap-2 border border-border bg-primary p-3 transition-colors hover:bg-primary/90 focus-within:ring-2 focus-within:ring-inset focus-within:ring-foreground"
    >
      {run?.notebookUrl && (
        <a
          ref={notebookLinkRef}
          href={run.notebookUrl}
          target="_blank"
          rel="noreferrer"
          aria-label={`Open ${displayName} notebook in new tab`}
          className="absolute inset-0 cursor-pointer"
        >
          <span className="sr-only"> (opens in new tab)</span>
        </a>
      )}

      {/* top part */}
      <div className="min-w-0 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-background">{label}</h3>
          {bellMessage && (
            <RunNotebookBell
              message={bellMessage}
              onActivate={() => notebookLinkRef.current?.click()}
            />
          )}
        </div>
        {run ? (
          <>
            <div className="flex min-w-0 items-center gap-2">
              <h4
                title={displayName}
                className={`min-w-0 flex-1 wrap-break-word text-sm font-semibold text-background ${run.notebookUrl ? 'group-hover:underline underline-offset-2' : ''
                  }`}
              >
                {displayName}
              </h4>
              {!run.notebookUrl && (
                <span className="shrink-0 text-xs text-muted-foreground">
                  No URL
                </span>
              )}
            </div>
            <p
              title={formatGmt8Timestamp(run.createdAt)}
              className="font-mono text-xs text-background"
            >
              {formatDaysAgo(run.createdAt)}
            </p>
          </>
        ) : (
          <p className="text-sm text-background">{emptyMessage}</p>
        )}
      </div>

      {/* view ... -> section */}
      {run && (
        <Link
          to={to}
          search={{ run: run.id }}
          className="text-background relative z-10 inline-flex items-center gap-1 text-xs underline underline-offset-2"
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
  saran: DashboardData['metrics']['saran']
}

/**
 * Renders the Last Used Notebooks card with fixed Topics and Similarity panels
 * showing the Notebooks behind the newest saved analysis runs and status bells
 * when newer Saran or a newer Topic Run are available.
 */
export function LastUsedNotebooksCard({
  lastUsedNotebooks,
  saran,
}: LastUsedNotebooksCardProps) {
  const { topic, similarity } = lastUsedNotebooks
  // NOTE: show bell only on generated saran
  // const currentSaranCount = saran.generated + saran.manual
  const currentSaranCount = saran.generated

  const topicBellMessage =
    topic && currentSaranCount > topic.saranCount
      ? `New Saran since Topic Run #${topic.id}: ${currentSaranCount} recorded vs ${topic.saranCount} used`
      : null

  const similarityBellMessage =
    topic && similarity && similarity.topicRunId !== topic.id
      ? `Similarity Run #${similarity.id} uses Topic Run #${similarity.topicRunId}; latest is Topic Run #${topic.id}`
      : null

  return (
    <Card aria-label="Last Used Notebooks" className="flex min-h-0 flex-col">
      <CardHeader className="shrink-0">
        <CardTitle>Last Used Notebooks</CardTitle>
        <CardDescription>Latest notebooks used for topic modelling and similarity matching</CardDescription>
      </CardHeader>
      <CardContent className="grid min-h-0 flex-1 grid-rows-2 gap-3">
        <RunNotebookSlot
          source="topic"
          run={topic}
          bellMessage={topicBellMessage}
        />
        <RunNotebookSlot
          source="similarity"
          run={similarity}
          bellMessage={similarityBellMessage}
        />
      </CardContent>
    </Card>
  )
}
