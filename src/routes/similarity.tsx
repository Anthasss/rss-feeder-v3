// NOTE: Router
import { createFileRoute } from '@tanstack/react-router'

// NOTE: Components
import { RunBrowserContent } from '@/components/run-browser-content'
import { RunBrowserLayout } from '@/components/run-browser-layout'
import { SimilarityRunSidebar } from '@/components/similarity/similarity-run-sidebar'
import { SimilarityTopicSections } from '@/components/similarity/similarity-topic-sections'

// NOTE: Hooks
import { useRunBrowser } from '@/hooks/use-run-browser'

// NOTE: Libraries, server functions & types
import { SIMILARITY_RUNS_PAGE_SIZE } from '@/lib/page-sizes'
import { parsePositiveInt } from '@/lib/parse-positive-int'
import {
  getSimilarityRunFn,
  listSimilarityRunsFn,
} from '@/server/similarity-runs'
import type {
  ListSimilarityRunsResult,
  SimilarityRunDetail,
} from '@/server/similarity-runs-core'

interface SimilarityRunSearch {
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

export function parseSimilarityRunSearch(
  search: Record<string, unknown>,
): SimilarityRunSearch {
  const raw = search.run
  if (raw === undefined || raw === null) {
    return {}
  }
  const run = parseRunSearchParam(raw)
  return run === undefined ? { invalidRun: String(raw) } : { run }
}

export const Route = createFileRoute('/similarity')({
  validateSearch: (search: Record<string, unknown>): SimilarityRunSearch =>
    parseSimilarityRunSearch(search),
  loaderDeps: ({ search }) => ({ run: search.run }),
  loader: async ({ deps }) => {
    const initialRuns = await listSimilarityRunsFn({ data: { page: 1 } })
    const initialRun =
      deps.run !== undefined
        ? await getSimilarityRunFn({ data: { runId: deps.run } })
        : null
    return { initialRuns, initialRun, requestedRunId: deps.run }
  },
  component: SimilarityRouteComponent,
})

function SimilarityRouteComponent() {
  const { initialRuns, initialRun, requestedRunId } = Route.useLoaderData()
  const { run, invalidRun } = Route.useSearch()
  const navigate = Route.useNavigate()

  return (
    <SimilarityPage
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

const EMPTY_SIMILARITY_RUNS: ListSimilarityRunsResult = {
  items: [],
  totalCount: 0,
  page: 1,
  pageSize: SIMILARITY_RUNS_PAGE_SIZE,
  totalPages: 0,
}

interface SimilarityPageProps {
  initialRuns?: ListSimilarityRunsResult
  initialRun?: SimilarityRunDetail | null
  requestedRunId?: number
  runId?: number
  invalidRun?: string
  onSelectRun?: (runId: number) => void
}

export function SimilarityPage({
  initialRuns = EMPTY_SIMILARITY_RUNS,
  initialRun = null,
  requestedRunId,
  runId,
  invalidRun,
  onSelectRun,
}: SimilarityPageProps) {
  const browser = useRunBrowser({
    initialRuns,
    initialRun,
    requestedRunId,
    runId,
    invalidRun,
    onSelectRun,
    fetchRun: (runIdToFetch) =>
      getSimilarityRunFn({ data: { runId: runIdToFetch } }),
    listRuns: (page) => listSimilarityRunsFn({ data: { page } }),
    loadRunError: 'Failed to load Similarity Run.',
    loadMoreError: 'Failed to load more Similarity Runs.',
  })

  const sidebarTitle = browser.selectedRun
    ? `Similarity Run #${browser.selectedRun.id}`
    : 'Current Run'

  return (
    <RunBrowserLayout
      title="Similarity Analysis"
      description="Browse saved Similarity Runs and inspect the settings behind each one."
      isLoadingRun={browser.isLoadingRun}
      canRefresh={browser.canRefresh}
      onRefresh={browser.handleRefresh}
      loadError={browser.loadError}
      mainContent={
        // NOTE: Main content in the left column: run states + selected run detail
        <RunBrowserContent
          entityName="Similarity Run"
          entityNamePlural="Similarity Runs"
          emptyDescription="Run the similarity analysis notebook to save a Similarity Run. It will appear here once saved."
          runs={browser.runs}
          selectedRunId={browser.selectedRunId}
          selectedRun={browser.selectedRun}
          invalidRun={invalidRun}
          notFoundRunId={browser.notFoundRunId}
          isLoadingRun={browser.isLoadingRun}
          renderDetail={(run) => <SimilarityTopicSections run={run} />}
        />
      }
      sidebar={
        // NOTE: Run history sidebar in the right column
        <SimilarityRunSidebar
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
