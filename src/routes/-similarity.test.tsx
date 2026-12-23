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
  ListSimilarityRunsResult,
  SimilarityRankingLecturer,
  SimilarityRunDetail,
  SimilarityRunSummary,
} from '@/server/similarity-runs-core'

const mockGetSimilarityRunFn = vi.fn()
const mockListSimilarityRunsFn = vi.fn()
const mockShowErrorToast = vi.fn()

vi.mock('@/components/error-toast', () => ({
  showErrorToast: (message: string, options?: unknown) =>
    mockShowErrorToast(message, options),
}))

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (opts: Record<string, unknown>) => opts,
}))

vi.mock('@/server/similarity-runs', () => ({
  listSimilarityRunsFn: (opts?: { data?: unknown }) =>
    mockListSimilarityRunsFn(opts?.data),
  getSimilarityRunFn: (opts?: { data?: unknown }) =>
    mockGetSimilarityRunFn(opts?.data),
}))

import { SimilarityPage, parseSimilarityRunSearch } from './similarity'

function makeRun(overrides: Partial<SimilarityRunSummary> = {}): SimilarityRunSummary {
  return {
    id: 1,
    createdAt: new Date('2026-03-15T10:30:00.000Z'),
    topicRunId: 5,
    method: 'lda',
    titleLanguage: 'indonesian',
    kTop: 10,
    ...overrides,
  }
}

function makeDetail(overrides: Partial<SimilarityRunDetail> = {}): SimilarityRunDetail {
  return {
    ...makeRun(),
    notebook: 'similarity_analysis.ipynb',
    notebookUrl: 'https://example.com/notebooks/similarity_analysis.ipynb',
    topicRunSaranCount: 100,
    topicRunNumTopics: 10,
    topics: [
      {
        id: 10,
        runId: 5,
        method: 'lda',
        topicIndex: 1,
        label: 'Topic 1',
        interpretation: 'First topic interpretation',
        keywords: ['warga', 'jalan'],
        coherenceScore: 0.42,
        docCount: 12,
        prior: 0.15,
        topLecturers: [],
      },
      {
        id: 11,
        runId: 5,
        method: 'lda',
        topicIndex: 2,
        label: 'Topic 2',
        interpretation: 'Second topic interpretation',
        keywords: ['kota', 'pasar'],
        coherenceScore: 0.38,
        docCount: 8,
        prior: 0.12,
        topLecturers: [],
      },
    ],
    ...overrides,
  }
}

function makeTopic(
  overrides: Partial<Topic & { prior: number; topLecturers: SimilarityRankingLecturer[] }> = {},
): Topic & { prior: number; topLecturers: SimilarityRankingLecturer[] } {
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
    prior: 0.15,
    topLecturers: [],
    ...overrides,
  }
}

function makeListResult(
  items: SimilarityRunSummary[],
  overrides: Partial<ListSimilarityRunsResult> = {},
): ListSimilarityRunsResult {
  return {
    items,
    totalCount: items.length,
    page: 1,
    pageSize: 25,
    totalPages: items.length === 0 ? 0 : 1,
    ...overrides,
  }
}

describe('SimilarityPage', () => {
  beforeEach(() => {
    mockGetSimilarityRunFn.mockReset()
    mockListSimilarityRunsFn.mockReset()
  })

  afterEach(() => {
    cleanup()
  })

  it('lists saved Similarity Runs with GMT+8 creation time, method, title language, K, and Topic Run id', () => {
    const runs = [
      makeRun({
        id: 2,
        createdAt: new Date('2026-03-15T10:30:00.000Z'),
        method: 'lda',
        titleLanguage: 'indonesian',
        kTop: 10,
        topicRunId: 5,
      }),
      makeRun({
        id: 1,
        createdAt: new Date('2026-03-14T00:00:12.000Z'),
        method: 'lda_ga',
        titleLanguage: 'english',
        kTop: 15,
        topicRunId: 3,
      }),
    ]

    render(
      <SimilarityPage
        initialRuns={makeListResult(runs)}
        runId={2}
        initialRun={makeDetail({ id: 2 })}
      />,
    )

    // Click the sidebar title to show the run history list
    fireEvent.click(screen.getByRole('button', { name: /view run history/i }))

    const list = screen.getByRole('list', { name: /similarity runs/i })
    const items = within(list).getAllByRole('listitem')
    expect(items).toHaveLength(2)

    expect(
      within(items[0]).getByText(/2026-03-15 18:30 GMT\+8/),
    ).toBeInTheDocument()
    expect(within(items[0]).getByText(/lda/)).toBeInTheDocument()
    expect(within(items[0]).getByText(/indonesian/)).toBeInTheDocument()
    expect(within(items[0]).getByText(/K=10/)).toBeInTheDocument()
    expect(within(items[0]).getByText(/TR#5/)).toBeInTheDocument()

    expect(
      within(items[1]).getByText(/2026-03-14 08:00 GMT\+8/),
    ).toBeInTheDocument()
    expect(within(items[1]).getByText(/lda_ga/)).toBeInTheDocument()
    expect(within(items[1]).getByText(/english/)).toBeInTheDocument()
    expect(within(items[1]).getByText(/K=15/)).toBeInTheDocument()
    expect(within(items[1]).getByText(/TR#3/)).toBeInTheDocument()
  })

  it('auto-selects the newest Similarity Run when the URL has no run param', async () => {
    mockGetSimilarityRunFn.mockResolvedValue(makeDetail({ id: 3, kTop: 20 }))
    const onSelectRun = vi.fn()
    const runs = [makeRun({ id: 3 }), makeRun({ id: 2 }), makeRun({ id: 1 })]

    render(
      <SimilarityPage initialRuns={makeListResult(runs)} onSelectRun={onSelectRun} />,
    )

    await waitFor(() => {
      expect(mockGetSimilarityRunFn).toHaveBeenCalledWith({ runId: 3 })
    })
    expect(onSelectRun).toHaveBeenCalledWith(3)

    const metadata = await screen.findByRole('region', {
      name: /similarity run metadata/i,
    })
    expect(within(metadata).getByText('20')).toBeInTheDocument()
  })

  it('shows the run referenced by ?run= and marks it selected in the sidebar', () => {
    const runs = [
      makeRun({ id: 3, kTop: 10, topicRunId: 5 }),
      makeRun({ id: 2, kTop: 15, topicRunId: 3 }),
    ]

    render(
      <SimilarityPage
        initialRuns={makeListResult(runs)}
        runId={2}
        initialRun={makeDetail({ id: 2, kTop: 15 })}
      />,
    )

    // Open sidebar history to see the run list
    fireEvent.click(screen.getByRole('button', { name: /view run history/i }))

    expect(screen.getByRole('button', { name: /K=15/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: /K=10/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    )

    expect(mockGetSimilarityRunFn).not.toHaveBeenCalled()
  })

  it('fetches and shows a run when its sidebar entry is clicked', async () => {
    mockGetSimilarityRunFn.mockResolvedValue(makeDetail({ id: 1, kTop: 20 }))
    const onSelectRun = vi.fn()
    const runs = [
      makeRun({ id: 2, kTop: 10 }),
      makeRun({ id: 1, kTop: 20 }),
    ]

    render(
      <SimilarityPage
        initialRuns={makeListResult(runs)}
        runId={2}
        initialRun={makeDetail({ id: 2, kTop: 10 })}
        onSelectRun={onSelectRun}
      />,
    )

    // Open sidebar history
    fireEvent.click(screen.getByRole('button', { name: /view run history/i }))

    fireEvent.click(screen.getByRole('button', { name: /K=20/ }))

    await waitFor(() => {
      expect(mockGetSimilarityRunFn).toHaveBeenCalledWith({ runId: 1 })
    })
    expect(onSelectRun).toHaveBeenCalledWith(1)

    const metadata = await screen.findByRole('region', {
      name: /similarity run metadata/i,
    })
    await waitFor(() => {
      expect(within(metadata).getByText('20')).toBeInTheDocument()
    })
  })

  it('follows ?run= changes from browser back/forward', async () => {
    mockGetSimilarityRunFn.mockResolvedValue(makeDetail({ id: 1, kTop: 77 }))
    const runs = [makeRun({ id: 2 }), makeRun({ id: 1 })]

    const { rerender } = render(
      <SimilarityPage
        initialRuns={makeListResult(runs)}
        runId={2}
        initialRun={makeDetail({ id: 2 })}
      />,
    )

    rerender(
      <SimilarityPage initialRuns={makeListResult(runs)} runId={1} initialRun={null} />,
    )

    await waitFor(() => {
      expect(mockGetSimilarityRunFn).toHaveBeenCalledWith({ runId: 1 })
    })
    const metadata = await screen.findByRole('region', {
      name: /similarity run metadata/i,
    })
    await waitFor(() => {
      expect(within(metadata).getByText('77')).toBeInTheDocument()
    })
  })

  it('renders only the metadata the page uses, linking Topic Run to the Topic Run page', () => {
    const run = makeDetail({
      id: 7,
      createdAt: new Date('2026-03-15T10:30:00.000Z'),
      method: 'lda_ga',
      titleLanguage: 'english',
      kTop: 15,
      topicRunId: 5,
      topicRunSaranCount: 120,
      topicRunNumTopics: 10,
    })

    render(
      <SimilarityPage
        initialRuns={makeListResult([makeRun({ id: 7 })])}
        runId={7}
        initialRun={run}
      />,
    )

    const metadata = screen.getByRole('region', {
      name: /similarity run metadata/i,
    })
    expect(
      within(metadata).getByText('2026-03-15 18:30 GMT+8'),
    ).toBeInTheDocument()
    expect(within(metadata).getByText('similarity_analysis.ipynb')).toBeInTheDocument()
    expect(
      within(metadata).getByRole('heading', { name: 'Parameters' }),
    ).toBeInTheDocument()
    expect(
      within(metadata).getByRole('heading', { name: 'Topic Run' }),
    ).toBeInTheDocument()
    expect(within(metadata).getAllByText('lda_ga').length).toBeGreaterThan(0)
    expect(within(metadata).getByText('english')).toBeInTheDocument()
    expect(within(metadata).getByText('15')).toBeInTheDocument()
    expect(within(metadata).getByText('120')).toBeInTheDocument()
    expect(within(metadata).getByText('10')).toBeInTheDocument()

    expect(within(metadata).getByText('Topic run')).toBeInTheDocument()
    const topicRunLink = within(metadata).getByRole('link', {
      name: 'Topic Run 5',
    })
    expect(topicRunLink).toHaveTextContent('Topic Run 5')
    expect(topicRunLink).toHaveAttribute('href', '/topics?run=5')
    expect(topicRunLink).toHaveAttribute('target', '_blank')
    expect(topicRunLink).toHaveAttribute('rel', 'noreferrer')

    for (const removed of [
      'Version',
      'Config hash',
      'Notes',
      'Metrics',
      'Topic Priors',
      'Notebook URL',
    ]) {
      expect(within(metadata).queryByText(removed)).not.toBeInTheDocument()
    }
  })

  it('links the Notebook URL when recorded', () => {
    const run = makeDetail({
      id: 7,
      notebookUrl: 'https://example.com/notebooks/similarity_analysis.ipynb',
    })

    render(
      <SimilarityPage
        initialRuns={makeListResult([makeRun({ id: 7 })])}
        runId={7}
        initialRun={run}
      />,
    )

    const metadata = screen.getByRole('region', {
      name: /similarity run metadata/i,
    })
    expect(
      within(metadata).getByText('similarity_analysis.ipynb'),
    ).toBeInTheDocument()
    const link = within(metadata).getByRole('link', {
      name: /https:\/\/example\.com\/notebooks\/similarity_analysis\.ipynb/,
    })
    expect(link).toHaveAttribute(
      'href',
      'https://example.com/notebooks/similarity_analysis.ipynb',
    )
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noreferrer')
  })

  it('shows No URL when no Notebook URL is recorded', () => {
    const run = makeDetail({ id: 7, notebookUrl: '' })

    render(
      <SimilarityPage
        initialRuns={makeListResult([makeRun({ id: 7 })])}
        runId={7}
        initialRun={run}
      />,
    )

    const metadata = screen.getByRole('region', {
      name: /similarity run metadata/i,
    })
    expect(
      within(metadata).getByText('similarity_analysis.ipynb'),
    ).toBeInTheDocument()
    expect(within(metadata).getByText('No URL')).toBeInTheDocument()
    expect(
      within(metadata).queryByRole('link', {
        name: /https?:\/\//,
      }),
    ).not.toBeInTheDocument()
  })

  it('groups Topics with label, interpretation, prior, coherence, and keywords', () => {
    const run = makeDetail({
      id: 5,
      topics: [
        makeTopic({
          id: 1,
          method: 'lda',
          topicIndex: 1,
          label: 'LDA topic 1',
          interpretation: 'First summary',
          keywords: ['kota'],
          coherenceScore: 0.4,
          docCount: 3,
          prior: 0.15,
        }),
        makeTopic({
          id: 2,
          method: 'lda',
          topicIndex: 2,
          label: 'LDA topic 2',
          interpretation: 'Line one\nLine two',
          keywords: ['warga', 'jalan'],
          coherenceScore: 0.4567,
          docCount: 12,
          prior: 0.12,
        }),
      ],
    })

    render(
      <SimilarityPage
        initialRuns={makeListResult([makeRun({ id: 5 })])}
        runId={5}
        initialRun={run}
      />,
    )

    const topicCards = screen.getAllByRole('region', { name: /topic \d+/i })
    expect(topicCards).toHaveLength(2)

    const topic1 = screen.getByRole('region', { name: /topic 1/i })
    expect(within(topic1).getByText('LDA topic 1')).toBeInTheDocument()
    expect(within(topic1).getByText('First summary')).toBeInTheDocument()
    expect(within(topic1).getByText('Prior: 0.1500')).toBeInTheDocument()
    expect(within(topic1).getByText('Coherence: 0.400')).toBeInTheDocument()
    expect(within(topic1).getByText('Docs: 3')).toBeInTheDocument()
    expect(within(topic1).getByText('kota')).toBeInTheDocument()

    const topic2 = screen.getByRole('region', { name: /topic 2/i })
    expect(within(topic2).getByText('LDA topic 2')).toBeInTheDocument()
    expect(within(topic2).getByText('Line one Line two')).toBeInTheDocument()
    expect(within(topic2).getByText('Prior: 0.1200')).toBeInTheDocument()
    expect(within(topic2).getByText('Coherence: 0.457')).toBeInTheDocument()
    expect(within(topic2).getByText('Docs: 12')).toBeInTheDocument()
    expect(within(topic2).getByText('warga')).toBeInTheDocument()
    expect(within(topic2).getByText('jalan')).toBeInTheDocument()
  })

  it('renders the top-10 lecturer leaderboard per topic with rank, name, department, and score', () => {
    const run = makeDetail({
      id: 5,
      topics: [
        makeTopic({
          id: 1,
          topicIndex: 1,
          topLecturers: [
            {
              rank: 1,
              authorId: 10,
              name: 'Dr. Ani',
              department: 'Sistem Informasi',
              shrunkScore: 0.8712,
              supportingPublications: [],
            },
            {
              rank: 2,
              authorId: 20,
              name: 'Dr. Budi',
              department: 'Informatika',
              shrunkScore: 0.5123,
              supportingPublications: [],
            },
          ],
        }),
      ],
    })

    render(
      <SimilarityPage
        initialRuns={makeListResult([makeRun({ id: 5 })])}
        runId={5}
        initialRun={run}
      />,
    )

    const topicSection = screen.getByRole('region', { name: /topic 1/i })
    const entries = within(topicSection).getAllByRole('listitem')
    expect(entries).toHaveLength(2)
    expect(within(entries[0]).getByText('1')).toBeInTheDocument()
    expect(entries[0]).not.toHaveTextContent('#')
    expect(entries[0]).toHaveTextContent('Dr. Ani')
    expect(entries[0]).toHaveTextContent('Sistem Informasi')
    expect(entries[0]).toHaveTextContent('0.8712')
    expect(within(entries[1]).getByText('2')).toBeInTheDocument()
    expect(entries[1]).not.toHaveTextContent('#')
    expect(entries[1]).toHaveTextContent('Dr. Budi')
    expect(entries[1]).toHaveTextContent('Informatika')
    expect(entries[1]).toHaveTextContent('0.5123')
  })

  it('shows an empty message when a topic has no stored lecturers', () => {
    const run = makeDetail({
      id: 5,
      topics: [makeTopic({ id: 1, topicIndex: 1, topLecturers: [] })],
    })

    render(
      <SimilarityPage
        initialRuns={makeListResult([makeRun({ id: 5 })])}
        runId={5}
        initialRun={run}
      />,
    )

    expect(
      screen.getByText(/no lecturers stored for this topic/i),
    ).toBeInTheDocument()
  })

  it('nests supporting publications under each lecturer with title, link, year, and score', () => {
    const run = makeDetail({
      id: 5,
      topics: [
        makeTopic({
          id: 1,
          topicIndex: 1,
          topLecturers: [
            {
              rank: 1,
              authorId: 10,
              name: 'Dr. Ani',
              department: 'Sistem Informasi',
              shrunkScore: 0.8712,
              supportingPublications: [
                {
                  position: 1,
                  publicationId: 201,
                  title: 'Judul Publikasi',
                  url: 'https://example.com/pub-201',
                  year: 2020,
                  similarityScore: 0.8123,
                },
                {
                  position: 2,
                  publicationId: 202,
                  title: 'Tanpa Tautan',
                  url: null,
                  year: null,
                  similarityScore: 0.44,
                },
              ],
            },
          ],
        }),
      ],
    })

    render(
      <SimilarityPage
        initialRuns={makeListResult([makeRun({ id: 5 })])}
        runId={5}
        initialRun={run}
      />,
    )

    const lecturerEntry = screen.getByText('Dr. Ani').closest('li')
    expect(lecturerEntry).not.toBeNull()
    const publications = within(lecturerEntry as HTMLElement).getAllByRole(
      'listitem',
    )
    expect(publications).toHaveLength(2)

    const link = within(publications[0] as HTMLElement).getByRole('link', {
      name: 'Judul Publikasi',
    })
    expect(link).toHaveAttribute('href', 'https://example.com/pub-201')
    expect(publications[0]).toHaveTextContent('2020')
    expect(publications[0]).toHaveTextContent('0.8123')

    expect(
      within(publications[1] as HTMLElement).queryByRole('link'),
    ).not.toBeInTheDocument()
    expect(publications[1]).toHaveTextContent('Tanpa Tautan')
    expect(publications[1]).toHaveTextContent('0.4400')
  })

  it('shows an empty message when a lecturer has no supporting publications', () => {
    const run = makeDetail({
      id: 5,
      topics: [
        makeTopic({
          id: 1,
          topicIndex: 1,
          topLecturers: [
            {
              rank: 1,
              authorId: 10,
              name: 'Dr. Ani',
              department: 'Sistem Informasi',
              shrunkScore: 0.8712,
              supportingPublications: [],
            },
          ],
        }),
      ],
    })

    render(
      <SimilarityPage
        initialRuns={makeListResult([makeRun({ id: 5 })])}
        runId={5}
        initialRun={run}
      />,
    )

    expect(
      screen.getByText(/no supporting publications stored/i),
    ).toBeInTheDocument()
  })

  it('appends the next page when Load more is clicked, keeping the list intact while pending, then hides the control on the last page', async () => {
    const page1Runs = [makeRun({ id: 3 }), makeRun({ id: 2 })]
    const page2Runs = [makeRun({ id: 1 })]
    let resolvePage2: ((value: ListSimilarityRunsResult) => void) | undefined
    mockListSimilarityRunsFn.mockReturnValue(
      new Promise<ListSimilarityRunsResult>((resolve) => {
        resolvePage2 = resolve
      }),
    )

    render(
      <SimilarityPage
        initialRuns={makeListResult(page1Runs, { totalCount: 3, totalPages: 2 })}
        runId={3}
        initialRun={makeDetail({ id: 3 })}
      />,
    )

    // Open sidebar history to see the run list and load more button
    fireEvent.click(screen.getByRole('button', { name: /view run history/i }))

    fireEvent.click(screen.getByRole('button', { name: /load more/i }))

    expect(mockListSimilarityRunsFn).toHaveBeenCalledWith({ page: 2 })
    expect(screen.getByRole('button', { name: /load more/i })).toBeDisabled()

    const list = screen.getByRole('list', { name: /similarity runs/i })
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
    let resolveRefresh: ((value: SimilarityRunDetail) => void) | undefined
    mockGetSimilarityRunFn.mockReturnValue(
      new Promise<SimilarityRunDetail>((resolve) => {
        resolveRefresh = resolve
      }),
    )

    render(
      <SimilarityPage
        initialRuns={makeListResult([makeRun({ id: 5, kTop: 10 })])}
        runId={5}
        initialRun={makeDetail({ id: 5, kTop: 10 })}
      />,
    )

    const sidebar = screen.getByRole('region', {
      name: /similarity runs sidebar/i,
    })
    fireEvent.click(within(sidebar).getByRole('button', { name: /refresh/i }))

    expect(mockGetSimilarityRunFn).toHaveBeenCalledWith({ runId: 5 })
    expect(
      within(sidebar).getByRole('button', { name: /refresh/i }),
    ).toBeDisabled()

    resolveRefresh?.(makeDetail({ id: 5, kTop: 20 }))

    await waitFor(() => {
      expect(
        within(sidebar).getByRole('button', { name: /refresh/i }),
      ).toBeEnabled()
    })
    const metadata = screen.getByRole('region', {
      name: /similarity run metadata/i,
    })
    expect(within(metadata).getByText('20')).toBeInTheDocument()
  })

  it('shows a not-found state for a missing ?run= while the sidebar stays usable', async () => {
    mockGetSimilarityRunFn.mockResolvedValueOnce(null)
    mockGetSimilarityRunFn.mockResolvedValueOnce(makeDetail({ id: 2, kTop: 15 }))
    const runs = [makeRun({ id: 2, kTop: 15 }), makeRun({ id: 1 })]

    render(
      <SimilarityPage initialRuns={makeListResult(runs)} runId={99} initialRun={null} />,
    )

    expect(await screen.findByText(/similarity run not found/i)).toBeInTheDocument()

    // Open sidebar history to verify it remains usable
    fireEvent.click(screen.getByRole('button', { name: /view run history/i }))

    const list = screen.getByRole('list', { name: /similarity runs/i })
    expect(within(list).getAllByRole('listitem')).toHaveLength(2)

    fireEvent.click(screen.getByRole('button', { name: /K=15/ }))

    await waitFor(() => {
      expect(mockGetSimilarityRunFn).toHaveBeenCalledWith({ runId: 2 })
    })
    const metadata = await screen.findByRole('region', {
      name: /similarity run metadata/i,
    })
    expect(within(metadata).getByText('15')).toBeInTheDocument()
  })

  it('shows an empty state and does not fetch when no Similarity Run has been saved', () => {
    render(<SimilarityPage initialRuns={makeListResult([])} />)

    expect(screen.getByText(/no similarity runs yet/i)).toBeInTheDocument()
    expect(mockGetSimilarityRunFn).not.toHaveBeenCalled()
  })

  it('validates the ?run= search param and keeps invalid values for the not-found state', () => {
    expect(parseSimilarityRunSearch({ run: '5' })).toEqual({ run: 5 })
    expect(parseSimilarityRunSearch({ run: 5 })).toEqual({ run: 5 })
    expect(parseSimilarityRunSearch({ run: 'abc' })).toEqual({ invalidRun: 'abc' })
    expect(parseSimilarityRunSearch({ run: '-1' })).toEqual({ invalidRun: '-1' })
    expect(parseSimilarityRunSearch({})).toEqual({})
  })

  it('shows a not-found state for an invalid ?run= value instead of auto-selecting', () => {
    const runs = [makeRun({ id: 2 }), makeRun({ id: 1 })]

    render(<SimilarityPage initialRuns={makeListResult(runs)} invalidRun="abc" />)

    expect(screen.getByText(/not a valid Similarity Run id/i)).toBeInTheDocument()
    expect(mockGetSimilarityRunFn).not.toHaveBeenCalled()
  })

  it('shows the invalid-run message even when no Similarity Runs exist', () => {
    render(<SimilarityPage initialRuns={makeListResult([])} invalidRun="abc" />)

    expect(screen.getByText(/not a valid Similarity Run id/i)).toBeInTheDocument()
    expect(screen.queryByText(/no similarity runs yet/i)).not.toBeInTheDocument()
  })

  it('toggles between metadata and history from the sidebar title', () => {
    render(
      <SimilarityPage
        initialRuns={makeListResult([makeRun({ id: 1 })])}
        runId={1}
        initialRun={makeDetail({ id: 1 })}
      />,
    )

    const title = screen.getByRole('button', { name: 'Similarity Run #1' })
    expect(
      screen.getByRole('region', { name: /similarity run metadata/i }),
    ).toBeInTheDocument()

    fireEvent.click(title)

    expect(
      screen.getByRole('list', { name: /similarity runs/i }),
    ).toBeInTheDocument()
    expect(title).toHaveAttribute('aria-expanded', 'true')

    fireEvent.click(title)

    expect(
      screen.getByRole('region', { name: /similarity run metadata/i }),
    ).toBeInTheDocument()
    expect(title).toHaveAttribute('aria-expanded', 'false')
  })

  it('does not re-fetch a ?run= that the loader already resolved as missing', () => {
    render(
      <SimilarityPage
        initialRuns={makeListResult([makeRun({ id: 2 })])}
        runId={99}
        requestedRunId={99}
        initialRun={null}
      />,
    )

    expect(screen.getByText(/similarity run not found/i)).toBeInTheDocument()
    expect(mockGetSimilarityRunFn).not.toHaveBeenCalled()
  })

  it('shows error feedback when fetching fails', async () => {
    mockGetSimilarityRunFn.mockRejectedValue(new Error('Network error'))
    const runs = [makeRun({ id: 2 }), makeRun({ id: 1 })]

    render(
      <SimilarityPage
        initialRuns={makeListResult(runs)}
        runId={2}
        initialRun={makeDetail({ id: 2 })}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /refresh/i }))

    await waitFor(() => {
      expect(mockShowErrorToast).toHaveBeenCalledWith(
        expect.stringMatching(/network error/i),
        expect.objectContaining({ id: 'run-browser-error' }),
      )
    })
  })
})