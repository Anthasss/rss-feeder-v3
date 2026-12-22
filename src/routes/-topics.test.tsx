import '@testing-library/jest-dom/vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Topic } from '@/db/schema'
import type {
  ListTopicRunsResult,
  TopicRunDetail,
  TopicRunSummary,
} from '@/server/topic-runs-core'

const mockGetTopicRunFn = vi.fn()
const mockListTopicRunsFn = vi.fn()

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (opts: Record<string, unknown>) => opts,
}))

vi.mock('@/server/topic-runs', () => ({
  listTopicRunsFn: (opts?: { data?: unknown }) =>
    mockListTopicRunsFn(opts?.data),
  getTopicRunFn: (opts?: { data?: unknown }) => mockGetTopicRunFn(opts?.data),
}))

import { TopicsPage, parseTopicRunSearch } from './topics'

function makeRun(overrides: Partial<TopicRunSummary> = {}): TopicRunSummary {
  return {
    id: 1,
    createdAt: new Date('2026-03-15T10:30:00.000Z'),
    saranCount: 120,
    numTopics: 10,
    nTopWords: 5,
    llmModel: 'gemini-3.5-flash-lite',
    ...overrides,
  }
}

function makeDetail(overrides: Partial<TopicRunDetail> = {}): TopicRunDetail {
  return {
    ...makeRun(),
    hyperparameters: {
      jumlah_topik: 10,
      alpha: 0.1,
      beta: 0.01,
      n_top_words: 5,
      n_iter: 1500,
      ukuran_populasi: 20,
      probabilitas_crossover: 0.8,
      probabilitas_mutasi: 0.2,
      max_generasi: 50,
      patience: 5,
    },
    topics: [],
    notebook: 'Pemodelan_Topik_Saran_v2_Basa_DB',
    notebookUrl: 'https://example.com/notebooks/topic-modeling.ipynb',
    ...overrides,
  }
}

function makeTopic(overrides: Partial<Topic> = {}): Topic {
  return {
    id: 1,
    runId: 5,
    method: 'lda',
    topicIndex: 1,
    label: 'Topic 1',
    interpretation: 'Interpretation 1',
    keywords: ['warga', 'jalan'],
    coherenceScore: 0.42,
    docCount: 12,
    ...overrides,
  }
}

function makeListResult(
  items: TopicRunSummary[],
  overrides: Partial<ListTopicRunsResult> = {},
): ListTopicRunsResult {
  return {
    items,
    totalCount: items.length,
    page: 1,
    pageSize: 25,
    totalPages: items.length === 0 ? 0 : 1,
    ...overrides,
  }
}

describe('TopicsPage', () => {
  beforeEach(() => {
    mockGetTopicRunFn.mockReset()
    mockListTopicRunsFn.mockReset()
  })

  afterEach(() => {
    cleanup()
  })

  it('lists saved Topic Runs with GMT+8 creation time, Saran count, and topic count', () => {
    const runs = [
      makeRun({
        id: 2,
        createdAt: new Date('2026-03-15T10:30:00.000Z'),
        saranCount: 120,
        numTopics: 10,
      }),
      makeRun({
        id: 1,
        createdAt: new Date('2026-03-14T00:00:12.000Z'),
        saranCount: 80,
        numTopics: 8,
      }),
    ]

    render(
      <TopicsPage
        initialRuns={makeListResult(runs)}
        runId={2}
        initialRun={makeDetail({ id: 2 })}
      />,
    )

    // Click the sidebar title to show the run history list
    fireEvent.click(screen.getByRole('button', { name: /view run history/i }))

    const list = screen.getByRole('list', { name: /topic runs/i })
    const items = within(list).getAllByRole('listitem')
    expect(items).toHaveLength(2)

    expect(
      within(items[0]).getByText(/2026-03-15 18:30 GMT\+8/),
    ).toBeInTheDocument()
    expect(within(items[0]).getByText(/120 Saran/)).toBeInTheDocument()
    expect(within(items[0]).getByText(/10 topics/)).toBeInTheDocument()

    expect(
      within(items[1]).getByText(/2026-03-14 08:00 GMT\+8/),
    ).toBeInTheDocument()
    expect(within(items[1]).getByText(/80 Saran/)).toBeInTheDocument()
    expect(within(items[1]).getByText(/8 topics/)).toBeInTheDocument()
  })

  it('auto-selects the newest Topic Run when the URL has no run param', async () => {
    mockGetTopicRunFn.mockResolvedValue(makeDetail({ id: 3, saranCount: 90 }))
    const onSelectRun = vi.fn()
    const runs = [makeRun({ id: 3 }), makeRun({ id: 2 }), makeRun({ id: 1 })]

    render(
      <TopicsPage initialRuns={makeListResult(runs)} onSelectRun={onSelectRun} />,
    )

    await waitFor(() => {
      expect(mockGetTopicRunFn).toHaveBeenCalledWith({ runId: 3 })
    })
    expect(onSelectRun).toHaveBeenCalledWith(3)

    const metadata = await screen.findByRole('region', {
      name: /topic run metadata/i,
    })
    expect(within(metadata).getByText('90')).toBeInTheDocument()
  })

  it('shows the run referenced by ?run= and marks it selected in the sidebar', () => {
    const runs = [
      makeRun({ id: 3, saranCount: 120 }),
      makeRun({ id: 2, saranCount: 55 }),
    ]

    render(
      <TopicsPage
        initialRuns={makeListResult(runs)}
        runId={2}
        initialRun={makeDetail({ id: 2, saranCount: 55 })}
      />,
    )

    // Open sidebar history to see the run list
    fireEvent.click(screen.getByRole('button', { name: /view run history/i }))

    expect(screen.getByRole('button', { name: /55 Saran/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: /120 Saran/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    )

    expect(mockGetTopicRunFn).not.toHaveBeenCalled()
  })

  it('fetches and shows a run when its sidebar entry is clicked', async () => {
    mockGetTopicRunFn.mockResolvedValue(makeDetail({ id: 1, saranCount: 42 }))
    const onSelectRun = vi.fn()
    const runs = [
      makeRun({ id: 2, saranCount: 120 }),
      makeRun({ id: 1, saranCount: 42 }),
    ]

    render(
      <TopicsPage
        initialRuns={makeListResult(runs)}
        runId={2}
        initialRun={makeDetail({ id: 2, saranCount: 120 })}
        onSelectRun={onSelectRun}
      />,
    )

    // Open sidebar history
    fireEvent.click(screen.getByRole('button', { name: /view run history/i }))

    fireEvent.click(screen.getByRole('button', { name: /42 Saran/ }))

    await waitFor(() => {
      expect(mockGetTopicRunFn).toHaveBeenCalledWith({ runId: 1 })
    })
    expect(onSelectRun).toHaveBeenCalledWith(1)

    const metadata = await screen.findByRole('region', {
      name: /topic run metadata/i,
    })
    await waitFor(() => {
      expect(within(metadata).getByText('42')).toBeInTheDocument()
    })
  })

  it('follows ?run= changes from browser back/forward', async () => {
    mockGetTopicRunFn.mockResolvedValue(makeDetail({ id: 1, saranCount: 77 }))
    const runs = [makeRun({ id: 2 }), makeRun({ id: 1 })]

    const { rerender } = render(
      <TopicsPage
        initialRuns={makeListResult(runs)}
        runId={2}
        initialRun={makeDetail({ id: 2 })}
      />,
    )

    rerender(
      <TopicsPage initialRuns={makeListResult(runs)} runId={1} initialRun={null} />,
    )

    await waitFor(() => {
      expect(mockGetTopicRunFn).toHaveBeenCalledWith({ runId: 1 })
    })
    const metadata = await screen.findByRole('region', {
      name: /topic run metadata/i,
    })
    await waitFor(() => {
      expect(within(metadata).getByText('77')).toBeInTheDocument()
    })
  })

  it('renders the metadata card and hyperparameters with humanized and raw keys', () => {
    const run = makeDetail({
      id: 7,
      createdAt: new Date('2026-03-15T10:30:00.000Z'),
      saranCount: 120,
      numTopics: 12,
      nTopWords: 4,
      llmModel: 'gemini-3.5-flash-lite',
      hyperparameters: {
        jumlah_topik: 9,
        alpha: 0.1,
        custom_flag: true,
        nested_settings: [1, 2],
        ga: { population: 20 },
      },
    })

    render(
      <TopicsPage
        initialRuns={makeListResult([makeRun({ id: 7 })])}
        runId={7}
        initialRun={run}
      />,
    )

    const metadata = screen.getByRole('region', {
      name: /topic run metadata/i,
    })
    expect(
      within(metadata).getByText('2026-03-15 18:30 GMT+8'),
    ).toBeInTheDocument()
    expect(within(metadata).getByText('120')).toBeInTheDocument()
    expect(within(metadata).getByText('12')).toBeInTheDocument()
    expect(within(metadata).getByText('4')).toBeInTheDocument()
    expect(
      within(metadata).getByText('gemini-3.5-flash-lite'),
    ).toBeInTheDocument()

    expect(within(metadata).getByText('Jumlah Topik')).toBeInTheDocument()
    expect(within(metadata).getByText('Alpha')).toBeInTheDocument()
    expect(within(metadata).getByText('custom_flag')).toBeInTheDocument()
    expect(within(metadata).getByText('true')).toBeInTheDocument()
    expect(within(metadata).getByText(/\[\s*1,\s*2\s*\]/)).toBeInTheDocument()
    expect(within(metadata).getByText('population')).toBeInTheDocument()
    expect(within(metadata).getByText('20')).toBeInTheDocument()
  })

  it('shows the notebook name as the metadata header and lists the metadata rows', () => {
    const run = makeDetail({
      id: 7,
      notebook: 'Pemodelan_Topik_Saran_v2_Basa_DB',
      notebookUrl: 'https://example.com/notebooks/topic-modeling.ipynb',
    })

    render(
      <TopicsPage
        initialRuns={makeListResult([makeRun({ id: 7 })])}
        runId={7}
        initialRun={run}
      />,
    )

    const metadata = screen.getByRole('region', {
      name: /topic run metadata/i,
    })
    expect(
      within(metadata).getByText('Pemodelan_Topik_Saran_v2_Basa_DB'),
    ).toBeInTheDocument()

    const labels = ['Created', 'URL', 'Saran', 'Topics', 'Top words', 'LLM model']
    for (const label of labels) {
      expect(within(metadata).getByText(label)).toBeInTheDocument()
    }
  })

  it('sections the metadata into notebook, coherence, and hyperparameters regions', () => {
    const run = makeDetail({
      id: 7,
      notebook: 'Pemodelan_Topik_Saran_v2_Basa_DB',
      hyperparameters: { jumlah_topik: 9, ga: { population: 20 } },
    })

    render(
      <TopicsPage
        initialRuns={makeListResult([makeRun({ id: 7 })])}
        runId={7}
        initialRun={run}
      />,
    )

    const metadata = screen.getByRole('region', {
      name: /topic run metadata/i,
    })
    expect(
      within(metadata).getByRole('heading', {
        name: 'Pemodelan_Topik_Saran_v2_Basa_DB',
      }),
    ).toBeInTheDocument()

    const coherence = within(metadata).getByRole('region', {
      name: 'Coherence',
    })
    expect(
      within(metadata).getAllByRole('heading', { name: /coherence/i }),
    ).toHaveLength(1)
    expect(
      within(coherence).getByText(
        /no coherence scores recorded for lda or lda \+ ga/i,
      ),
    ).toBeInTheDocument()

    const hyperparameters = within(metadata).getByRole('region', {
      name: 'Hyperparameters',
    })
    expect(within(hyperparameters).getByText('Jumlah Topik')).toBeInTheDocument()
    expect(within(hyperparameters).getByText('population')).toBeInTheDocument()
  })

  it('falls back to the Topic Run id as the metadata header when the notebook name is missing', () => {
    const run = makeDetail({ id: 7, notebook: '' })

    render(
      <TopicsPage
        initialRuns={makeListResult([makeRun({ id: 7 })])}
        runId={7}
        initialRun={run}
      />,
    )

    const metadata = screen.getByRole('region', {
      name: /topic run metadata/i,
    })
    expect(within(metadata).getByText('Topic Run #7')).toBeInTheDocument()
  })

  it('renders the notebook URL as a wrapping underlined link that opens in a new tab with an external-link hint', () => {
    const notebookUrl =
      'https://colab.research.google.com/drive/abc123?usp=sharing#scrollTo=def456'
    const run = makeDetail({ id: 7, notebookUrl })

    render(
      <TopicsPage
        initialRuns={makeListResult([makeRun({ id: 7 })])}
        runId={7}
        initialRun={run}
      />,
    )

    const metadata = screen.getByRole('region', {
      name: /topic run metadata/i,
    })
    const link = within(metadata).getByRole('link')
    expect(link).toHaveTextContent(notebookUrl)
    expect(link).toHaveAttribute('href', notebookUrl)
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noreferrer')
    expect(link).toHaveClass('break-all', 'underline', 'underline-offset-2')

    const icon = link.querySelector('svg')
    expect(icon).not.toBeNull()
    expect(icon).toHaveAttribute('aria-hidden', 'true')
    expect(icon).toHaveClass('ml-1', 'inline-block', 'h-3.5', 'w-3.5')

    expect(within(link).getByText(/\(opens in new tab\)/)).toHaveClass(
      'sr-only',
    )
  })

  it('shows No URL without a link or icon when the notebook URL is missing', () => {
    const run = makeDetail({ id: 7, notebookUrl: '' })

    render(
      <TopicsPage
        initialRuns={makeListResult([makeRun({ id: 7 })])}
        runId={7}
        initialRun={run}
      />,
    )

    const metadata = screen.getByRole('region', {
      name: /topic run metadata/i,
    })
    const noUrl = within(metadata).getByText('No URL')
    expect(noUrl).toBeInTheDocument()
    expect(within(metadata).queryByRole('link')).not.toBeInTheDocument()
    expect(noUrl.closest('dd')?.querySelector('svg')).toBeNull()
  })

  it('groups Topics into LDA, LDA + GA, and Full LLM sections with row details and em-dash metrics', () => {
    const run = makeDetail({
      id: 5,
      topics: [
        makeTopic({
          id: 1,
          method: 'full_llm',
          label: 'Full LLM topic',
          interpretation: 'LLM summary',
          keywords: ['llm'],
          coherenceScore: null,
          docCount: null,
        }),
        makeTopic({
          id: 2,
          method: 'lda',
          topicIndex: 1,
          label: 'LDA topic 1',
          interpretation: 'First summary',
          keywords: ['kota'],
          coherenceScore: 0.4,
          docCount: 3,
        }),
        makeTopic({
          id: 3,
          method: 'lda_ga',
          label: 'GA topic 1',
          interpretation: 'GA summary',
          keywords: ['pasar'],
          coherenceScore: 0.5123,
          docCount: 8,
        }),
        makeTopic({
          id: 4,
          method: 'lda',
          topicIndex: 2,
          label: 'LDA topic 2',
          interpretation: 'Line one\nLine two',
          keywords: ['warga', 'jalan'],
          coherenceScore: 0.4567,
          docCount: 12,
        }),
      ],
    })

    render(
      <TopicsPage
        initialRuns={makeListResult([makeRun({ id: 5 })])}
        runId={5}
        initialRun={run}
      />,
    )

    const methodHeadings = screen.getAllByRole('heading', {
      level: 2,
      name: /^(LDA|LDA \+ GA|Full LLM) \d+ topics?$/,
    })
    expect(methodHeadings.map((heading) => heading.textContent)).toEqual([
      'LDA 2 topics',
      'LDA + GA 1 topic',
      'Full LLM 1 topic',
    ])

    const ldaSection = screen.getByRole('region', { name: 'LDA topics' })
    const ldaRows = within(ldaSection).getAllByRole('row').slice(1)
    expect(
      ldaRows.map((row) => within(row).getAllByRole('cell')[1].textContent),
    ).toEqual(['LDA topic 1', 'LDA topic 2'])

    const ldaTopic2 = within(ldaSection).getByRole('row', {
      name: /LDA topic 2/,
    })
    expect(within(ldaTopic2).getByText(/Line one Line two/)).toBeInTheDocument()
    expect(within(ldaTopic2).getByText('warga')).toBeInTheDocument()
    expect(within(ldaTopic2).getByText('jalan')).toBeInTheDocument()
    expect(within(ldaTopic2).getByText('0.457')).toBeInTheDocument()
    expect(within(ldaTopic2).getByText('12')).toBeInTheDocument()

    const gaSection = screen.getByRole('region', { name: 'LDA + GA topics' })
    expect(within(gaSection).getByText('GA topic 1')).toBeInTheDocument()
    expect(within(gaSection).getByText('0.512')).toBeInTheDocument()

    const fullSection = screen.getByRole('region', { name: 'Full LLM topics' })
    const fullRow = within(fullSection).getByRole('row', {
      name: /Full LLM topic/,
    })
    expect(within(fullRow).getAllByText('—')).toHaveLength(2)
  })

  it('appends the next page when Load more is clicked, keeping the list intact while pending, then hides the control on the last page', async () => {
    const page1Runs = [makeRun({ id: 3 }), makeRun({ id: 2 })]
    const page2Runs = [makeRun({ id: 1 })]
    let resolvePage2: ((value: ListTopicRunsResult) => void) | undefined
    mockListTopicRunsFn.mockReturnValue(
      new Promise<ListTopicRunsResult>((resolve) => {
        resolvePage2 = resolve
      }),
    )

    render(
      <TopicsPage
        initialRuns={makeListResult(page1Runs, { totalCount: 3, totalPages: 2 })}
        runId={3}
        initialRun={makeDetail({ id: 3 })}
      />,
    )

    // Open sidebar history to see the run list and load more button
    fireEvent.click(screen.getByRole('button', { name: /view run history/i }))

    fireEvent.click(screen.getByRole('button', { name: /load more/i }))

    expect(mockListTopicRunsFn).toHaveBeenCalledWith({ page: 2 })
    expect(screen.getByRole('button', { name: /load more/i })).toBeDisabled()

    const list = screen.getByRole('list', { name: /topic runs/i })
    expect(within(list).getAllByRole('listitem')).toHaveLength(2)

    resolvePage2?.(
      makeListResult(page2Runs, { page: 2, totalCount: 3, totalPages: 2 }),
    )

    await waitFor(() => {
      expect(within(list).getAllByRole('listitem')).toHaveLength(3)
    })
    expect(
      screen.queryByRole('button', { name: /load more/i }),
    ).not.toBeInTheDocument()
  })

  it('re-fetches the selected run on refresh, disabling the control while pending', async () => {
    let resolveRefresh: ((value: TopicRunDetail) => void) | undefined
    mockGetTopicRunFn.mockReturnValue(
      new Promise<TopicRunDetail>((resolve) => {
        resolveRefresh = resolve
      }),
    )

    render(
      <TopicsPage
        initialRuns={makeListResult([makeRun({ id: 5, saranCount: 120 })])}
        runId={5}
        initialRun={makeDetail({ id: 5, saranCount: 120 })}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /refresh/i }))

    expect(mockGetTopicRunFn).toHaveBeenCalledWith({ runId: 5 })
    expect(screen.getByRole('button', { name: /refresh/i })).toBeDisabled()

    resolveRefresh?.(makeDetail({ id: 5, saranCount: 200 }))

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /refresh/i })).toBeEnabled()
    })
    const metadata = screen.getByRole('region', {
      name: /topic run metadata/i,
    })
    expect(within(metadata).getByText('200')).toBeInTheDocument()
  })

  it('shows a not-found state for a missing ?run= while the sidebar stays usable', async () => {
    mockGetTopicRunFn.mockResolvedValueOnce(null)
    mockGetTopicRunFn.mockResolvedValueOnce(makeDetail({ id: 2, saranCount: 55 }))
    const runs = [makeRun({ id: 2, saranCount: 55 }), makeRun({ id: 1 })]

    render(
      <TopicsPage initialRuns={makeListResult(runs)} runId={99} initialRun={null} />,
    )

    expect(await screen.findByText(/topic run not found/i)).toBeInTheDocument()

    // Open sidebar history to verify it remains usable
    fireEvent.click(screen.getByRole('button', { name: /view run history/i }))

    const list = screen.getByRole('list', { name: /topic runs/i })
    expect(within(list).getAllByRole('listitem')).toHaveLength(2)

    fireEvent.click(screen.getByRole('button', { name: /55 Saran/ }))

    await waitFor(() => {
      expect(mockGetTopicRunFn).toHaveBeenCalledWith({ runId: 2 })
    })
    const metadata = await screen.findByRole('region', {
      name: /topic run metadata/i,
    })
    expect(within(metadata).getByText('55')).toBeInTheDocument()
  })

  it('shows an empty state and does not fetch when no Topic Run has been saved', () => {
    render(<TopicsPage initialRuns={makeListResult([])} />)

    expect(screen.getByText(/no topic runs yet/i)).toBeInTheDocument()
    expect(mockGetTopicRunFn).not.toHaveBeenCalled()
  })

  it('validates the ?run= search param and keeps invalid values for the not-found state', () => {
    expect(parseTopicRunSearch({ run: '5' })).toEqual({ run: 5 })
    expect(parseTopicRunSearch({ run: 5 })).toEqual({ run: 5 })
    expect(parseTopicRunSearch({ run: 'abc' })).toEqual({ invalidRun: 'abc' })
    expect(parseTopicRunSearch({ run: '-1' })).toEqual({ invalidRun: '-1' })
    expect(parseTopicRunSearch({})).toEqual({})
  })

  it('shows a not-found state for an invalid ?run= value instead of auto-selecting', () => {
    const runs = [makeRun({ id: 2 }), makeRun({ id: 1 })]

    render(<TopicsPage initialRuns={makeListResult(runs)} invalidRun="abc" />)

    expect(screen.getByText(/not a valid Topic Run id/i)).toBeInTheDocument()
    expect(mockGetTopicRunFn).not.toHaveBeenCalled()
  })

  it('does not re-fetch a ?run= that the loader already resolved as missing', () => {
    render(
      <TopicsPage
        initialRuns={makeListResult([makeRun({ id: 2 })])}
        runId={99}
        requestedRunId={99}
        initialRun={null}
      />,
    )

    expect(screen.getByText(/topic run not found/i)).toBeInTheDocument()
    expect(mockGetTopicRunFn).not.toHaveBeenCalled()
  })

  it('falls back to raw JSON when hyperparameters are not a plain object', () => {
    render(
      <TopicsPage
        initialRuns={makeListResult([makeRun({ id: 7 })])}
        runId={7}
        initialRun={makeDetail({ id: 7, hyperparameters: ['legacy', 1] })}
      />,
    )

    const metadata = screen.getByRole('region', {
      name: /topic run metadata/i,
    })
    expect(
      within(metadata).getByText(/\[\s*"legacy",\s*1\s*\]/),
    ).toBeInTheDocument()
  })

  it('repositions sidebar to the right and integrates default metadata into the sidebar', () => {
    const run = makeDetail({
      id: 7,
      createdAt: new Date('2026-03-15T10:30:00.000Z'),
      saranCount: 120,
      numTopics: 12,
      nTopWords: 4,
      llmModel: 'gemini-3.5-flash-lite',
    })

    const { container } = render(
      <TopicsPage
        initialRuns={makeListResult([makeRun({ id: 7 })])}
        runId={7}
        initialRun={run}
      />,
    )

    const grid = container.querySelector('.grid.gap-6')
    expect(grid).toHaveClass('lg:grid-cols-[minmax(0,1fr)_minmax(18rem,22rem)]')

    const sidebar = screen.getByRole('region', { name: /topic runs sidebar/i })
    const metadata = screen.getByRole('region', { name: /topic run metadata/i })
    
    const sidebarColumn = sidebar.closest('.space-y-6')
    expect(sidebarColumn).toContainElement(sidebar)
    expect(sidebarColumn).toContainElement(metadata)
  })
})
