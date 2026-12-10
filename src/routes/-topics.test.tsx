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

import { TopicsPage } from './topics'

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

    expect(screen.getByRole('button', { name: /55 Saran/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: /120 Saran/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    )

    const metadata = screen.getByRole('region', {
      name: /topic run metadata/i,
    })
    expect(within(metadata).getByText('55')).toBeInTheDocument()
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

  it('shows an empty state and does not fetch when no Topic Run has been saved', () => {
    render(<TopicsPage initialRuns={makeListResult([])} />)

    expect(screen.getByText(/no topic runs yet/i)).toBeInTheDocument()
    expect(mockGetTopicRunFn).not.toHaveBeenCalled()
  })
})
