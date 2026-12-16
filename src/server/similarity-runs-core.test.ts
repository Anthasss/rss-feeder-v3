import { describe, expect, it } from 'vitest'
import type { SimilarityRun, Topic } from '@/db/schema'
import { SIMILARITY_RUNS_PAGE_SIZE } from '@/lib/page-sizes'
import {
  SimilarityRunsValidationError,
  getSimilarityRun,
  listSimilarityRuns,
  resolvePublicationTitle,
  type SimilarityRankingLecturer,
  type SimilarityRunDetail,
  type SimilarityRunSummary,
  type SimilarityRunsRepository,
  type SimilaritySupportingPublication,
} from './similarity-runs-core'

function makeSimilarityRun(overrides: Partial<SimilarityRun> = {}): SimilarityRun {
  return {
    id: 1,
    createdAt: new Date('2026-01-10T12:00:00.000Z'),
    notebook: 'similarity_analysis.ipynb',
    notebookVersion: 'v9',
    notebookUrl: 'https://example.com/notebooks/similarity_analysis.ipynb',
    topicRunId: 5,
    method: 'lda',
    titleLanguage: 'indonesian',
    kTop: 10,
    topicPriors: [
      { topicId: 1, prior: 0.15 },
      { topicId: 2, prior: 0.12 },
    ],
    params: { some_param: 'value' },
    metrics: { runtime_sec: 120 },
    configHash: 'abc123',
    notes: 'Test run',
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

function toSummary(run: SimilarityRun): SimilarityRunSummary {
  return {
    id: run.id,
    createdAt: run.createdAt,
    notebook: run.notebook,
    notebookVersion: run.notebookVersion,
    notebookUrl: run.notebookUrl,
    topicRunId: run.topicRunId,
    method: run.method,
    titleLanguage: run.titleLanguage,
    kTop: run.kTop,
    configHash: run.configHash,
    notes: run.notes,
  }
}

interface RankingFixture {
  runId: number
  topicId: number
  authorId: number
  authorName: string
  department: string
  rank: number
  shrunkScore: number
}

interface PublicationFixture {
  runId: number
  topicId: number
  rank: number
  position: number
  publicationId: number
  title: string
  url: string | null
  year: number | null
  similarityScore: number
}

function createInMemorySimilarityRunsRepo(
  runs: SimilarityRun[] = [],
  topicRows: Topic[] = [],
  rankingRows: RankingFixture[] = [],
  publicationRows: PublicationFixture[] = [],
): SimilarityRunsRepository {
  return {
    async listSimilarityRuns({ limit, offset }) {
      const sorted = [...runs].sort((a, b) => {
        const timeDiff = b.createdAt.getTime() - a.createdAt.getTime()
        return timeDiff !== 0 ? timeDiff : b.id - a.id
      })
      return {
        items: sorted.slice(offset, offset + limit).map(toSummary),
        totalCount: sorted.length,
      }
    },
    async getSimilarityRun(runId) {
      const run = runs.find((candidate) => candidate.id === runId)
      if (!run) {
        return null
      }
      // Build topic priors map from run.topicPriors
      const priorsMap = new Map<number, number>()
      if (Array.isArray(run.topicPriors)) {
        for (const entry of run.topicPriors) {
          if (
            typeof entry === 'object' &&
            entry !== null &&
            'topicId' in entry &&
            'prior' in entry &&
            typeof entry.topicId === 'number' &&
            typeof entry.prior === 'number'
          ) {
            priorsMap.set(entry.topicId, entry.prior)
          }
        }
      }

      // Group supporting publications by topic and rank for this run
      const publicationsByRanking = new Map<
        string,
        SimilaritySupportingPublication[]
      >()
      for (const row of publicationRows.filter(
        (candidate) => candidate.runId === run.id,
      )) {
        const key = `${row.topicId}:${row.rank}`
        const entries = publicationsByRanking.get(key) ?? []
        entries.push({
          position: row.position,
          publicationId: row.publicationId,
          title: row.title,
          url: row.url,
          year: row.year,
          similarityScore: row.similarityScore,
        })
        publicationsByRanking.set(key, entries)
      }

      // Group ranking rows by topic for this run
      const rankingsByTopic = new Map<number, SimilarityRankingLecturer[]>()
      for (const row of rankingRows.filter((candidate) => candidate.runId === run.id)) {
        const entries = rankingsByTopic.get(row.topicId) ?? []
        entries.push({
          rank: row.rank,
          authorId: row.authorId,
          name: row.authorName,
          department: row.department,
          shrunkScore: row.shrunkScore,
          supportingPublications: (
            publicationsByRanking.get(`${row.topicId}:${row.rank}`) ?? []
          ).sort((a, b) => a.position - b.position),
        })
        rankingsByTopic.set(row.topicId, entries)
      }

      // Filter and sort topics by topicIndex
      const filteredTopics = topicRows
        .filter((topic) => topic.runId === run.topicRunId && topic.method === run.method)
        .sort((a, b) => a.topicIndex - b.topicIndex)
        .map((topic) => ({
          ...topic,
          prior: priorsMap.get(topic.id) ?? 0,
          topLecturers: (rankingsByTopic.get(topic.id) ?? []).sort(
            (a, b) => a.rank - b.rank,
          ),
        }))

      const detail: SimilarityRunDetail = {
        ...toSummary(run),
        topicPriors: run.topicPriors as SimilarityRunDetail['topicPriors'],
        params: run.params as SimilarityRunDetail['params'],
        metrics: run.metrics as SimilarityRunDetail['metrics'],
        topicRunSaranCount: 100,
        topicRunNumTopics: 10,
        topics: filteredTopics,
      }
      return detail
    },
  }
}

describe('listSimilarityRuns', () => {
  it('returns Similarity Runs ordered newest-first with an id tie-break', async () => {
    const sharedTime = new Date('2026-01-10T00:00:00.000Z')
    const runs = [
      makeSimilarityRun({ id: 1, createdAt: sharedTime, kTop: 10 }),
      makeSimilarityRun({
        id: 2,
        createdAt: new Date('2026-01-11T08:30:00.000Z'),
        kTop: 20,
      }),
      makeSimilarityRun({ id: 3, createdAt: sharedTime, kTop: 30 }),
    ]

    const result = await listSimilarityRuns({}, { repo: createInMemorySimilarityRunsRepo(runs) })

    expect(result.items.map((run) => run.id)).toEqual([2, 3, 1])
    expect(result.items[0]).toMatchObject({
      id: 2,
      kTop: 20,
      method: 'lda',
      titleLanguage: 'indonesian',
      notebookUrl: 'https://example.com/notebooks/similarity_analysis.ipynb',
      createdAt: new Date('2026-01-11T08:30:00.000Z'),
    })
    expect(result.items[0]).not.toHaveProperty('topicPriors')
    expect(result.items[0]).not.toHaveProperty('params')
    expect(result.items[0]).not.toHaveProperty('metrics')
  })

  it('returns an empty list with zero total pages when no Similarity Run exists', async () => {
    const result = await listSimilarityRuns({}, { repo: createInMemorySimilarityRunsRepo() })

    expect(result).toEqual({
      items: [],
      totalCount: 0,
      page: 1,
      pageSize: SIMILARITY_RUNS_PAGE_SIZE,
      totalPages: 0,
    })
  })

  it('paginates at 25 Similarity Runs per page with total count and page metadata', async () => {
    const runs = Array.from({ length: 30 }, (_, index) =>
      makeSimilarityRun({
        id: index + 1,
        createdAt: new Date(Date.UTC(2026, 0, 1, 0, index, 0)),
      }),
    )
    const repo = createInMemorySimilarityRunsRepo(runs)

    const page1 = await listSimilarityRuns({ page: 1 }, { repo })
    expect(page1.totalCount).toBe(30)
    expect(page1.page).toBe(1)
    expect(page1.pageSize).toBe(25)
    expect(page1.totalPages).toBe(2)
    expect(page1.items).toHaveLength(25)
    expect(page1.items[0]?.id).toBe(30)
    expect(page1.items[24]?.id).toBe(6)

    const page2 = await listSimilarityRuns({ page: 2 }, { repo })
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
      makeSimilarityRun({
        id: index + 1,
        createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, index)),
      }),
    )
    const repo = createInMemorySimilarityRunsRepo(runs)

    const middle = await listSimilarityRuns({ page: 2 }, { repo })
    expect(middle.totalCount).toBe(51)
    expect(middle.totalPages).toBe(3)
    expect(middle.items).toHaveLength(SIMILARITY_RUNS_PAGE_SIZE)
    expect(middle.items[0]?.id).toBe(26)
    expect(middle.items[24]?.id).toBe(2)

    const last = await listSimilarityRuns({ page: 3 }, { repo })
    expect(last.totalCount).toBe(51)
    expect(last.totalPages).toBe(3)
    expect(last.items.map((run) => run.id)).toEqual([1])

    const beyond = await listSimilarityRuns({ page: 4 }, { repo })
    expect(beyond.items).toEqual([])
    expect(beyond.totalCount).toBe(51)
    expect(beyond.page).toBe(4)
    expect(beyond.totalPages).toBe(3)
  })

  it('rejects page values that are not positive integers', async () => {
    const repo = createInMemorySimilarityRunsRepo()

    await expect(listSimilarityRuns({ page: 0 }, { repo })).rejects.toThrow(
      SimilarityRunsValidationError,
    )
    await expect(listSimilarityRuns({ page: -3 }, { repo })).rejects.toThrow(
      SimilarityRunsValidationError,
    )
    await expect(listSimilarityRuns({ page: 1.5 }, { repo })).rejects.toThrow(
      SimilarityRunsValidationError,
    )
  })
})

describe('getSimilarityRun', () => {
  it('returns the run with its metadata, topic priors, params, metrics, and joined topics', async () => {
    const run = makeSimilarityRun({
      id: 7,
      topicPriors: [
        { topicId: 10, prior: 0.15 },
        { topicId: 11, prior: 0.12 },
      ],
      params: { estimator: 'lda', alpha: 0.1 },
      metrics: { runtime_sec: 45 },
    })
    const topicsForRun = [
      makeTopic({ id: 10, runId: 5, method: 'lda', topicIndex: 1 }),
      makeTopic({ id: 11, runId: 5, method: 'lda', topicIndex: 2 }),
      makeTopic({ id: 12, runId: 5, method: 'full_llm', topicIndex: 1 }),
    ]
    const repo = createInMemorySimilarityRunsRepo([run], topicsForRun)

    const detail = await getSimilarityRun({ runId: 7 }, { repo })

    expect(detail).toMatchObject({
      id: 7,
      notebook: 'similarity_analysis.ipynb',
      notebookVersion: 'v9',
      notebookUrl: 'https://example.com/notebooks/similarity_analysis.ipynb',
      topicRunId: 5,
      method: 'lda',
      titleLanguage: 'indonesian',
      kTop: 10,
      topicPriors: [
        { topicId: 10, prior: 0.15 },
        { topicId: 11, prior: 0.12 },
      ],
      params: { estimator: 'lda', alpha: 0.1 },
      metrics: { runtime_sec: 45 },
      configHash: 'abc123',
      notes: 'Test run',
      topicRunSaranCount: 100,
      topicRunNumTopics: 10,
    })
    expect(detail?.topics.map((topic) => topic.id)).toEqual([10, 11])
    expect(detail?.topics[0]).toMatchObject({ prior: 0.15 })
    expect(detail?.topics[1]).toMatchObject({ prior: 0.12 })
  })

  it('orders topics by topic index ascending, regardless of repository row order', async () => {
    const run = makeSimilarityRun({ id: 7, topicRunId: 5 })
    const topicsForRun = [
      makeTopic({ id: 10, runId: 5, method: 'lda', topicIndex: 3 }),
      makeTopic({ id: 11, runId: 5, method: 'lda', topicIndex: 1 }),
      makeTopic({ id: 12, runId: 5, method: 'lda', topicIndex: 2 }),
    ]
    const repo = createInMemorySimilarityRunsRepo([run], topicsForRun)

    const detail = await getSimilarityRun({ runId: 7 }, { repo })

    expect(detail?.topics.map((topic) => topic.topicIndex)).toEqual([1, 2, 3])
  })

  it('filters topics by method matching the run method', async () => {
    const run = makeSimilarityRun({ id: 7, method: 'lda', topicRunId: 5 })
    const topicsForRun = [
      makeTopic({ id: 10, runId: 5, method: 'lda', topicIndex: 1 }),
      makeTopic({ id: 11, runId: 5, method: 'lda_ga', topicIndex: 1 }),
      makeTopic({ id: 12, runId: 5, method: 'full_llm', topicIndex: 1 }),
    ]
    const repo = createInMemorySimilarityRunsRepo([run], topicsForRun)

    const detail = await getSimilarityRun({ runId: 7 }, { repo })

    expect(detail?.topics.map((topic) => topic.id)).toEqual([10])
    expect(detail?.topics[0].method).toBe('lda')
  })

  it('attaches top lecturers to each topic joined with author identity, ordered by rank', async () => {
    const run = makeSimilarityRun({ id: 7, topicRunId: 5, method: 'lda' })
    const topicsForRun = [
      makeTopic({ id: 10, runId: 5, method: 'lda', topicIndex: 1 }),
      makeTopic({ id: 11, runId: 5, method: 'lda', topicIndex: 2 }),
    ]
    const rankings: RankingFixture[] = [
      {
        runId: 7,
        topicId: 10,
        authorId: 3,
        authorName: 'Dr. C',
        department: 'Informatika',
        rank: 2,
        shrunkScore: 0.51,
      },
      {
        runId: 7,
        topicId: 10,
        authorId: 1,
        authorName: 'Dr. A',
        department: 'Sistem Informasi',
        rank: 1,
        shrunkScore: 0.87,
      },
      {
        runId: 7,
        topicId: 11,
        authorId: 2,
        authorName: 'Dr. B',
        department: 'Matematika',
        rank: 1,
        shrunkScore: 0.66,
      },
    ]
    const repo = createInMemorySimilarityRunsRepo([run], topicsForRun, rankings)

    const detail = await getSimilarityRun({ runId: 7 }, { repo })

    expect(detail?.topics[0]?.topLecturers).toEqual([
      {
        rank: 1,
        authorId: 1,
        name: 'Dr. A',
        department: 'Sistem Informasi',
        shrunkScore: 0.87,
        supportingPublications: [],
      },
      {
        rank: 2,
        authorId: 3,
        name: 'Dr. C',
        department: 'Informatika',
        shrunkScore: 0.51,
        supportingPublications: [],
      },
    ])
    expect(detail?.topics[1]?.topLecturers).toEqual([
      {
        rank: 1,
        authorId: 2,
        name: 'Dr. B',
        department: 'Matematika',
        shrunkScore: 0.66,
        supportingPublications: [],
      },
    ])
  })

  it('returns an empty top lecturer list for a topic without rankings', async () => {
    const run = makeSimilarityRun({ id: 7, topicRunId: 5 })
    const topicsForRun = [makeTopic({ id: 10, runId: 5, method: 'lda' })]
    const repo = createInMemorySimilarityRunsRepo([run], topicsForRun)

    const detail = await getSimilarityRun({ runId: 7 }, { repo })

    expect(detail?.topics[0]?.topLecturers).toEqual([])
  })

  it('ignores ranking rows belonging to other runs', async () => {
    const run = makeSimilarityRun({ id: 7, topicRunId: 5 })
    const topicsForRun = [makeTopic({ id: 10, runId: 5, method: 'lda' })]
    const rankings: RankingFixture[] = [
      {
        runId: 8,
        topicId: 10,
        authorId: 1,
        authorName: 'Dr. A',
        department: 'Informatika',
        rank: 1,
        shrunkScore: 0.9,
      },
    ]
    const repo = createInMemorySimilarityRunsRepo([run], topicsForRun, rankings)

    const detail = await getSimilarityRun({ runId: 7 }, { repo })

    expect(detail?.topics[0]?.topLecturers).toEqual([])
  })

  it('attaches supporting publications to each lecturer ordered by position', async () => {
    const run = makeSimilarityRun({ id: 7, topicRunId: 5, method: 'lda' })
    const topicsForRun = [
      makeTopic({ id: 10, runId: 5, method: 'lda', topicIndex: 1 }),
    ]
    const rankings: RankingFixture[] = [
      {
        runId: 7,
        topicId: 10,
        authorId: 1,
        authorName: 'Dr. A',
        department: 'Informatika',
        rank: 1,
        shrunkScore: 0.87,
      },
    ]
    const publications: PublicationFixture[] = [
      {
        runId: 7,
        topicId: 10,
        rank: 1,
        position: 2,
        publicationId: 202,
        title: 'Second pub',
        url: null,
        year: 2021,
        similarityScore: 0.44,
      },
      {
        runId: 7,
        topicId: 10,
        rank: 1,
        position: 1,
        publicationId: 201,
        title: 'First pub',
        url: 'https://example.com/201',
        year: 2020,
        similarityScore: 0.81,
      },
    ]
    const repo = createInMemorySimilarityRunsRepo(
      [run],
      topicsForRun,
      rankings,
      publications,
    )

    const detail = await getSimilarityRun({ runId: 7 }, { repo })

    expect(
      detail?.topics[0]?.topLecturers[0]?.supportingPublications,
    ).toEqual([
      {
        position: 1,
        publicationId: 201,
        title: 'First pub',
        url: 'https://example.com/201',
        year: 2020,
        similarityScore: 0.81,
      },
      {
        position: 2,
        publicationId: 202,
        title: 'Second pub',
        url: null,
        year: 2021,
        similarityScore: 0.44,
      },
    ])
  })

  it('returns an empty supporting publication list when none are stored', async () => {
    const run = makeSimilarityRun({ id: 7, topicRunId: 5, method: 'lda' })
    const topicsForRun = [
      makeTopic({ id: 10, runId: 5, method: 'lda', topicIndex: 1 }),
    ]
    const rankings: RankingFixture[] = [
      {
        runId: 7,
        topicId: 10,
        authorId: 1,
        authorName: 'Dr. A',
        department: 'Informatika',
        rank: 1,
        shrunkScore: 0.87,
      },
    ]
    const repo = createInMemorySimilarityRunsRepo(
      [run],
      topicsForRun,
      rankings,
    )

    const detail = await getSimilarityRun({ runId: 7 }, { repo })

    expect(
      detail?.topics[0]?.topLecturers[0]?.supportingPublications,
    ).toEqual([])
  })

  it('returns null when the Similarity Run does not exist', async () => {
    const repo = createInMemorySimilarityRunsRepo([makeSimilarityRun({ id: 1 })])

    await expect(getSimilarityRun({ runId: 99 }, { repo })).resolves.toBeNull()
  })

  it('rejects run ids that are not positive integers', async () => {
    const repo = createInMemorySimilarityRunsRepo()

    await expect(getSimilarityRun({ runId: 0 }, { repo })).rejects.toThrow(
      SimilarityRunsValidationError,
    )
    await expect(getSimilarityRun({ runId: -1 }, { repo })).rejects.toThrow(
      SimilarityRunsValidationError,
    )
    await expect(getSimilarityRun({ runId: 2.5 }, { repo })).rejects.toThrow(
      SimilarityRunsValidationError,
    )
    await expect(getSimilarityRun({}, { repo })).rejects.toThrow(
      SimilarityRunsValidationError,
    )
  })
})

describe('resolvePublicationTitle', () => {
  const publication = {
    title: 'Original title',
    titleIndonesian: 'Judul Indonesia',
    titleEnglish: 'English title',
  }

  it('prefers the configured language title', () => {
    expect(resolvePublicationTitle(publication, 'indonesian')).toBe(
      'Judul Indonesia',
    )
    expect(resolvePublicationTitle(publication, 'english')).toBe(
      'English title',
    )
    expect(resolvePublicationTitle(publication, 'original')).toBe(
      'Original title',
    )
  })

  it('falls back to the original title when the translation is missing', () => {
    expect(
      resolvePublicationTitle(
        { ...publication, titleIndonesian: null },
        'indonesian',
      ),
    ).toBe('Original title')
    expect(
      resolvePublicationTitle({ ...publication, titleEnglish: null }, 'english'),
    ).toBe('Original title')
    expect(
      resolvePublicationTitle({ ...publication, titleEnglish: '' }, 'english'),
    ).toBe('Original title')
    expect(
      resolvePublicationTitle(
        { ...publication, titleIndonesian: '' },
        'indonesian',
      ),
    ).toBe('Original title')
  })
})