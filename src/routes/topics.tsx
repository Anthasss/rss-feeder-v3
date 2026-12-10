import * as React from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { TopicMethodSections } from '@/components/topics/topic-method-sections'
import { TopicRunMetadataCard } from '@/components/topics/topic-run-metadata-card'
import { TopicRunSidebar } from '@/components/topics/topic-run-sidebar'
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { getErrorMessage } from '@/lib/error'
import { parsePositiveInt } from '@/lib/parse-positive-int'
import { getTopicRunFn, listTopicRunsFn } from '@/server/topic-runs'
import {
  TOPIC_RUNS_PAGE_SIZE,
  type ListTopicRunsResult,
  type TopicRunDetail,
} from '@/server/topic-runs-core'

interface TopicRunSearch {
  run?: number
}

function parseRunSearchParam(value: unknown): number | undefined {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value > 0 ? value : undefined
  }
  if (typeof value === 'string') {
    return parsePositiveInt(value)
  }
  return undefined
}

export const Route = createFileRoute('/topics')({
  validateSearch: (search: Record<string, unknown>): TopicRunSearch => {
    const run = parseRunSearchParam(search.run)
    return run === undefined ? {} : { run }
  },
  loaderDeps: ({ search }) => ({ run: search.run }),
  loader: async ({ deps }) => {
    const initialRuns = await listTopicRunsFn({ data: { page: 1 } })
    const initialRun =
      deps.run !== undefined
        ? await getTopicRunFn({ data: { runId: deps.run } })
        : null
    return { initialRuns, initialRun }
  },
  component: TopicsRouteComponent,
})

function TopicsRouteComponent() {
  const { initialRuns, initialRun } = Route.useLoaderData()
  const { run } = Route.useSearch()
  const navigate = Route.useNavigate()

  return (
    <TopicsPage
      initialRuns={initialRuns}
      initialRun={initialRun}
      runId={run}
      onSelectRun={(runId) => {
        void navigate({ search: { run: runId } })
      }}
    />
  )
}

const EMPTY_TOPIC_RUNS: ListTopicRunsResult = {
  items: [],
  totalCount: 0,
  page: 1,
  pageSize: TOPIC_RUNS_PAGE_SIZE,
  totalPages: 0,
}

interface TopicsPageProps {
  initialRuns?: ListTopicRunsResult
  initialRun?: TopicRunDetail | null
  runId?: number
  onSelectRun?: (runId: number) => void
}

export function TopicsPage({
  initialRuns = EMPTY_TOPIC_RUNS,
  initialRun = null,
  runId,
  onSelectRun,
}: TopicsPageProps) {
  const [runs] = React.useState(initialRuns)
  const [selectedRunId, setSelectedRunId] = React.useState<number | undefined>(
    runId ?? initialRun?.id,
  )
  const [selectedRun, setSelectedRun] = React.useState<TopicRunDetail | null>(
    initialRun,
  )
  const [isLoadingRun, setIsLoadingRun] = React.useState(false)
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const requestSeqRef = React.useRef(0)
  const onSelectRunRef = React.useRef(onSelectRun)
  onSelectRunRef.current = onSelectRun

  React.useEffect(() => {
    if (runId !== undefined) {
      setSelectedRunId((current) => (current === runId ? current : runId))
    }
  }, [runId])

  React.useEffect(() => {
    if (
      runId === undefined &&
      selectedRunId === undefined &&
      runs.items.length > 0
    ) {
      const newestId = runs.items[0].id
      setSelectedRunId(newestId)
      onSelectRunRef.current?.(newestId)
    }
  }, [runId, selectedRunId, runs])

  React.useEffect(() => {
    if (selectedRunId === undefined || selectedRun?.id === selectedRunId) {
      return
    }

    const requestId = ++requestSeqRef.current
    setIsLoadingRun(true)
    setLoadError(null)

    getTopicRunFn({ data: { runId: selectedRunId } })
      .then((run) => {
        if (requestId === requestSeqRef.current) {
          setSelectedRun(run)
        }
      })
      .catch((error: unknown) => {
        if (requestId === requestSeqRef.current) {
          setLoadError(getErrorMessage(error, 'Failed to load Topic Run.'))
        }
      })
      .finally(() => {
        if (requestId === requestSeqRef.current) {
          setIsLoadingRun(false)
        }
      })
  }, [selectedRunId, selectedRun?.id])

  function handleSelectRun(id: number) {
    setSelectedRunId(id)
    onSelectRun?.(id)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Topic Runs</h1>
          <p className="text-sm text-muted-foreground">
            Browse saved Topic Runs and inspect the settings behind each one.
          </p>
        </div>
        {isLoadingRun && (
          <span className="font-mono text-xs text-primary">Loading...</span>
        )}
      </div>

      {loadError && (
        <div
          role="alert"
          className="border border-destructive bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {loadError}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(16rem,20rem)_minmax(0,1fr)]">
        <TopicRunSidebar
          runs={runs.items}
          selectedRunId={selectedRunId}
          onSelectRun={handleSelectRun}
        />

        <div className="min-w-0 space-y-4">
          {runs.items.length === 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>No Topic Runs yet</CardTitle>
                <CardDescription>
                  Run the topic-modeling notebook to save a Topic Run. It will
                  appear here once saved.
                </CardDescription>
              </CardHeader>
            </Card>
          ) : selectedRun ? (
            <>
              <TopicRunMetadataCard run={selectedRun} />
              <TopicMethodSections topics={selectedRun.topics} />
            </>
          ) : (
            <Card>
              <CardHeader>
                <CardDescription>
                  {isLoadingRun
                    ? 'Loading Topic Run...'
                    : 'Select a Topic Run to view its metadata.'}
                </CardDescription>
              </CardHeader>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
