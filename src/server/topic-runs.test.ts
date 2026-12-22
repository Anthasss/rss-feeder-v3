import { describe, expect, it } from 'vitest'
import type { Topic, TopicRun } from '@/db/schema'
import { TOPIC_RUNS_PAGE_SIZE } from '@/lib/page-sizes'
import {
  TopicRunsValidationError,
  getTopicRun,
  listTopicRuns,
  type TopicRunDetail,
  type TopicRunSummary,
  type TopicRunsRepository,
} from './topic-runs-core'

function makeTopicRun(overrides: Partial<TopicRun> = {}): TopicRun {
  return {
    id: 1,
    createdAt: new Date('2026-01-10T12:00:00.000Z'),
    saranCount: 120,
    numTopics: 10,
    nTopWords: 5,
    llmModel: 'gemini-3.5-flash-lite',
    hyperparameters: { jumlah_topik: 10, alpha: 0.1 },
    notebook: 'Pemodelan_Topik_Saran_v2_Basa_DB',
    notebookUrl:
      'https://colab.research.google.com/drive/abc123?usp=sharing#scrollTo=def456',
    ...overrides,
  }
}

function makeTopic(overrides: Partial<Topic> = {}): Topic {
  return {
    id: 1,
    runId: 1,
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

function toSummary(run: TopicRun): TopicRunSummary {
  return {
    id: run.id,
    createdAt: run.createdAt,
    saranCount: run.saranCount,
    numTopics: run.numTopics,
    nTopWords: run.nTopWords,
    llmModel: run.llmModel,
  }
}

function createInMemoryTopicRunsRepo(
  runs: TopicRun[] = [],
  topicRows: Topic[] = [],
): TopicRunsRepository {
  return {
    async listTopicRuns({ limit, offset }) {
      const sorted = [...runs].sort((a, b) => {
        const timeDiff = b.createdAt.getTime() - a.createdAt.getTime()
        return timeDiff !== 0 ? timeDiff : b.id - a.id
      })
      return {
        items: sorted.slice(offset, offset + limit).map(toSummary),
        totalCount: sorted.length,
      }
    },
    async getTopicRun(runId) {
      const run = runs.find((candidate) => candidate.id === runId)
      if (!run) {
        return null
      }
      const detail: TopicRunDetail = {
        ...toSummary(run),
        hyperparameters: run.hyperparameters as TopicRunDetail['hyperparameters'],
        notebook: run.notebook,
        notebookUrl: run.notebookUrl,
        topics: topicRows.filter((topic) => topic.runId === runId),
      }
      return detail
    },
  }
}

describe('listTopicRuns', () => {
  it('returns Topic Runs ordered newest-first with an id tie-break', async () => {
    const sharedTime = new Date('2026-01-10T00:00:00.000Z')
    const runs = [
      makeTopicRun({ id: 1, createdAt: sharedTime, saranCount: 10 }),
      makeTopicRun({
        id: 2,
        createdAt: new Date('2026-01-11T08:30:00.000Z'),
        saranCount: 20,
      }),
      makeTopicRun({ id: 3, createdAt: sharedTime, saranCount: 30 }),
    ]

    const result = await listTopicRuns({}, { repo: createInMemoryTopicRunsRepo(runs) })

    expect(result.items.map((run) => run.id)).toEqual([2, 3, 1])
    expect(result.items[0]).toMatchObject({
      id: 2,
      saranCount: 20,
      numTopics: 10,
      nTopWords: 5,
      llmModel: 'gemini-3.5-flash-lite',
      createdAt: new Date('2026-01-11T08:30:00.000Z'),
    })
    expect(result.items[0]).not.toHaveProperty('hyperparameters')
    expect(result.items[0]).not.toHaveProperty('topics')
    expect(result.items[0]).not.toHaveProperty('notebook')
    expect(result.items[0]).not.toHaveProperty('notebookUrl')
  })

  it('returns an empty list with zero total pages when no Topic Run exists', async () => {
    const result = await listTopicRuns({}, { repo: createInMemoryTopicRunsRepo() })

    expect(result).toEqual({
      items: [],
      totalCount: 0,
      page: 1,
      pageSize: TOPIC_RUNS_PAGE_SIZE,
      totalPages: 0,
    })
  })

  it('paginates at 25 Topic Runs per page with total count and page metadata', async () => {
    const runs = Array.from({ length: 30 }, (_, index) =>
      makeTopicRun({
        id: index + 1,
        createdAt: new Date(Date.UTC(2026, 0, 1, 0, index, 0)),
      }),
    )
    const repo = createInMemoryTopicRunsRepo(runs)

    const page1 = await listTopicRuns({ page: 1 }, { repo })
    expect(page1.totalCount).toBe(30)
    expect(page1.page).toBe(1)
    expect(page1.pageSize).toBe(25)
    expect(page1.totalPages).toBe(2)
    expect(page1.items).toHaveLength(25)
    expect(page1.items[0]?.id).toBe(30)
    expect(page1.items[24]?.id).toBe(6)

    const page2 = await listTopicRuns({ page: 2 }, { repo })
    expect(page2.totalCount).toBe(30)
    expect(page2.page).toBe(2)
    expect(page2.pageSize).toBe(25)
    expect(page2.totalPages).toBe(2)
    expect(page2.items).toHaveLength(5)
    expect(page2.items[0]?.id).toBe(5)
    expect(page2.items[4]?.id).toBe(1)
  })

  it('handles page boundaries across several full pages and beyond the last page', async () => {
    const runs = Array.from({ length: 51 }, (_, index) =>
      makeTopicRun({
        id: index + 1,
        createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, index)),
      }),
    )
    const repo = createInMemoryTopicRunsRepo(runs)

    const middle = await listTopicRuns({ page: 2 }, { repo })
    expect(middle.totalCount).toBe(51)
    expect(middle.totalPages).toBe(3)
    expect(middle.items).toHaveLength(TOPIC_RUNS_PAGE_SIZE)
    expect(middle.items[0]?.id).toBe(26)
    expect(middle.items[24]?.id).toBe(2)

    const last = await listTopicRuns({ page: 3 }, { repo })
    expect(last.totalCount).toBe(51)
    expect(last.totalPages).toBe(3)
    expect(last.items.map((run) => run.id)).toEqual([1])

    const beyond = await listTopicRuns({ page: 4 }, { repo })
    expect(beyond.items).toEqual([])
    expect(beyond.totalCount).toBe(51)
    expect(beyond.page).toBe(4)
    expect(beyond.totalPages).toBe(3)
  })

  it('rejects page values that are not positive integers', async () => {
    const repo = createInMemoryTopicRunsRepo()

    await expect(listTopicRuns({ page: 0 }, { repo })).rejects.toThrow(
      TopicRunsValidationError,
    )
    await expect(listTopicRuns({ page: -3 }, { repo })).rejects.toThrow(
      TopicRunsValidationError,
    )
    await expect(listTopicRuns({ page: 1.5 }, { repo })).rejects.toThrow(
      TopicRunsValidationError,
    )
  })
})

describe('getTopicRun', () => {
  it('returns the run with its hyperparameters and topics', async () => {
    const run = makeTopicRun({
      id: 7,
      hyperparameters: { jumlah_topik: 10, alpha: 0.1 },
    })
    const topicsForRun = [
      makeTopic({ id: 1, runId: 7, method: 'lda', topicIndex: 1 }),
      makeTopic({ id: 2, runId: 7, method: 'full_llm', topicIndex: 1 }),
      makeTopic({ id: 3, runId: 9, method: 'lda', topicIndex: 1 }),
    ]
    const repo = createInMemoryTopicRunsRepo([run], topicsForRun)

    const detail = await getTopicRun({ runId: 7 }, { repo })

    expect(detail).toMatchObject({
      id: 7,
      saranCount: 120,
      numTopics: 10,
      nTopWords: 5,
      llmModel: 'gemini-3.5-flash-lite',
      hyperparameters: { jumlah_topik: 10, alpha: 0.1 },
    })
    expect(detail?.topics.map((topic) => topic.id)).toEqual([1, 2])
  })

  it('returns the notebook name and URL on the detail', async () => {
    const run = makeTopicRun({
      id: 7,
      notebook: 'Pemodelan_Topik_Saran_v2_Basa_DB',
      notebookUrl: 'https://example.com/notebooks/Pemodelan_Topik_Saran_v2_Basa_DB.ipynb',
    })
    const repo = createInMemoryTopicRunsRepo([run])

    const detail = await getTopicRun({ runId: 7 }, { repo })

    expect(detail).toMatchObject({
      notebook: 'Pemodelan_Topik_Saran_v2_Basa_DB',
      notebookUrl:
        'https://example.com/notebooks/Pemodelan_Topik_Saran_v2_Basa_DB.ipynb',
    })
  })

  it('orders topics by method (lda, lda_ga, full_llm) then index, regardless of repository row order', async () => {
    const run = makeTopicRun({ id: 7 })
    const topicsForRun = [
      makeTopic({ id: 1, runId: 7, method: 'full_llm', topicIndex: 2 }),
      makeTopic({ id: 2, runId: 7, method: 'lda_ga', topicIndex: 3 }),
      makeTopic({ id: 3, runId: 7, method: 'lda', topicIndex: 2 }),
      makeTopic({ id: 4, runId: 7, method: 'full_llm', topicIndex: 1 }),
      makeTopic({ id: 5, runId: 7, method: 'lda', topicIndex: 1 }),
      makeTopic({ id: 6, runId: 7, method: 'lda_ga', topicIndex: 1 }),
    ]
    const repo = createInMemoryTopicRunsRepo([run], topicsForRun)

    const detail = await getTopicRun({ runId: 7 }, { repo })

    expect(
      detail?.topics.map((topic) => [topic.method, topic.topicIndex]),
    ).toEqual([
      ['lda', 1],
      ['lda', 2],
      ['lda_ga', 1],
      ['lda_ga', 3],
      ['full_llm', 1],
      ['full_llm', 2],
    ])
  })

  it('returns null when the Topic Run does not exist', async () => {
    const repo = createInMemoryTopicRunsRepo([makeTopicRun({ id: 1 })])

    await expect(getTopicRun({ runId: 99 }, { repo })).resolves.toBeNull()
  })

  it('rejects run ids that are not positive integers', async () => {
    const repo = createInMemoryTopicRunsRepo()

    await expect(getTopicRun({ runId: 0 }, { repo })).rejects.toThrow(
      TopicRunsValidationError,
    )
    await expect(getTopicRun({ runId: -1 }, { repo })).rejects.toThrow(
      TopicRunsValidationError,
    )
    await expect(getTopicRun({ runId: 2.5 }, { repo })).rejects.toThrow(
      TopicRunsValidationError,
    )
    await expect(getTopicRun({}, { repo })).rejects.toThrow(
      TopicRunsValidationError,
    )
  })
})
