// NOTE: Router
import { createFileRoute } from '@tanstack/react-router'

// NOTE: Components
import { RunBrowserContent } from '@/components/run-browser-content'
import { RunBrowserLayout } from '@/components/run-browser-layout'
import { TopicMethodSections } from '@/components/topics/topic-method-sections'
import { TopicRunSidebar } from '@/components/topics/topic-run-sidebar'

// NOTE: Hooks
import { useRunBrowser } from '@/hooks/use-run-browser'

// NOTE: Libraries, server functions & types
import { TOPIC_RUNS_PAGE_SIZE } from '@/lib/page-sizes'
import { parsePositiveInt } from '@/lib/parse-positive-int'
import { getTopicRunFn, listTopicRunsFn } from '@/server/topic-runs'
import type {
  ListTopicRunsResult,
  TopicRunDetail,
} from '@/server/topic-runs-core'

interface TopicRunSearch {
  run?: number
  invalidRun?: string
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

export function parseTopicRunSearch(
  search: Record<string, unknown>,
): TopicRunSearch {
  const raw = search.run
  if (raw === undefined || raw === null) {
    return {}
  }
  const run = parseRunSearchParam(raw)
  return run === undefined ? { invalidRun: String(raw) } : { run }
}

export const Route = createFileRoute('/topics')({
  validateSearch: (search: Record<string, unknown>): TopicRunSearch =>
    parseTopicRunSearch(search),
  loaderDeps: ({ search }) => ({ run: search.run }),
  loader: async ({ deps }) => {
    const initialRuns = await listTopicRunsFn({ data: { page: 1 } })
    const initialRun =
      deps.run !== undefined
        ? await getTopicRunFn({ data: { runId: deps.run } })
        : null
    return { initialRuns, initialRun, requestedRunId: deps.run }
  },
  component: TopicsRouteComponent,
})

function TopicsRouteComponent() {
  const { initialRuns, initialRun, requestedRunId } = Route.useLoaderData()
  const { run, invalidRun } = Route.useSearch()
  const navigate = Route.useNavigate()

  return (
    <TopicsPage
      initialRuns={initialRuns}
      initialRun={initialRun}
      requestedRunId={requestedRunId}
      runId={run}
      invalidRun={invalidRun}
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
  requestedRunId?: number
  runId?: number
  invalidRun?: string
  onSelectRun?: (runId: number) => void
}

export function TopicsPage({
  initialRuns = EMPTY_TOPIC_RUNS,
  initialRun = null,
  requestedRunId,
  runId,
  invalidRun,
  onSelectRun,
}: TopicsPageProps) {
  const browser = useRunBrowser({
    initialRuns,
    initialRun,
    requestedRunId,
    runId,
    invalidRun,
    onSelectRun,
    fetchRun: (runIdToFetch) =>
      getTopicRunFn({ data: { runId: runIdToFetch } }),
    listRuns: (page) => listTopicRunsFn({ data: { page } }),
    loadRunError: 'Failed to load Topic Run.',
    loadMoreError: 'Failed to load more Topic Runs.',
  })

  const sidebarTitle = browser.selectedRun
    ? `Topic Run #${browser.selectedRun.id}`
    : 'Current Run'

  return (
    <RunBrowserLayout
      title="Topic Runs"
      description="Browse saved Topic Runs and inspect the settings behind each one."
      isLoadingRun={browser.isLoadingRun}
      canRefresh={browser.canRefresh}
      onRefresh={browser.handleRefresh}
      loadError={browser.loadError}
      mainContent={
        // NOTE: Main content in the left column: run states + selected run detail
        <RunBrowserContent
          entityName="Topic Run"
          entityNamePlural="Topic Runs"
          emptyDescription="Run the topic-modeling notebook to save a Topic Run. It will appear here once saved."
          runs={browser.runs}
          selectedRunId={browser.selectedRunId}
          selectedRun={browser.selectedRun}
          invalidRun={invalidRun}
          notFoundRunId={browser.notFoundRunId}
          isLoadingRun={browser.isLoadingRun}
          renderDetail={(run) => <TopicMethodSections topics={run.topics} />}
        />
      }
      sidebar={
        // NOTE: Run history sidebar in the right column
        <TopicRunSidebar
          selectedRun={browser.selectedRun}
          runs={browser.runs.items}
          selectedRunId={browser.selectedRunId}
          onSelectRun={browser.handleSelectRun}
          hasMore={browser.hasMore}
          isLoadingMore={browser.isLoadingMore}
          onLoadMore={() => void browser.handleLoadMore()}
          sidebarTitle={sidebarTitle}
          showHistoryToggle={true}
          isShowingHistory={browser.isShowingHistory}
          onToggleHistory={() =>
            browser.setIsShowingHistory((prev) => !prev)
          }
        />
      }
    />
  )
}
