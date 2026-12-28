import { describe, expect, it, vi } from 'vitest'
import {
  RECENT_FETCH_RUNS_LIMIT,
  getDashboardData,
  type DashboardFeedItem,
  type DashboardRepository,
  type LatestRunNotebook,
} from './dashboard-core'
import type { FetchRunHistoryItem } from './history-core'

function makeFeedItem(
  overrides: Partial<DashboardFeedItem> = {},
): DashboardFeedItem {
  return {
    id: 1,
    title: 'Example Tech Blog',
    url: 'https://example.com/feed.xml',
    isActive: true,
    lastFetchedAt: new Date('2026-03-15T10:30:00.000Z'),
    latestFetchRun: null,
    ...overrides,
  }
}

function makeFetchRun(
  overrides: Partial<FetchRunHistoryItem> = {},
): FetchRunHistoryItem {
  return {
    id: 100,
    feedId: 1,
    feedTitle: 'Example Tech Blog',
    status: 'success',
    trigger: 'manual',
    startedAt: new Date('2026-03-15T10:30:00.000Z'),
    finishedAt: new Date('2026-03-15T10:30:01.000Z'),
    durationMs: 1000,
    addedCount: 4,
    skippedCount: 2,
    errorMessage: null,
    ...overrides,
  }
}

function makeInMemoryDashboardRepository({
  topicRuns = [],
  similarityRuns = [],
}: {
  topicRuns?: LatestRunNotebook[]
  similarityRuns?: LatestRunNotebook[]
} = {}): DashboardRepository {
  const sortNewestFirst = (runs: LatestRunNotebook[]) =>
    [...runs].sort(
      (a, b) =>
        b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id,
    )
  return {
    getFeedCounts: vi.fn().mockResolvedValue({
      total: 0,
      active: 0,
      disabled: 0,
    }),
    getArticleCount: vi.fn().mockResolvedValue(0),
    getArticleSaranStatusCounts: vi.fn().mockResolvedValue({
      pending: 0,
      completed: 0,
      no_problem: 0,
      error: 0,
    }),
    getSaranCounts: vi.fn().mockResolvedValue({ generated: 0, manual: 0 }),
    listFeeds: vi.fn().mockResolvedValue([]),
    listRecentFetchRuns: vi.fn().mockResolvedValue([]),
    getLatestTopicRunNotebook: vi
      .fn()
      .mockImplementation(async () => sortNewestFirst(topicRuns)[0] ?? null),
    getLatestSimilarityRunNotebook: vi
      .fn()
      .mockImplementation(
        async () => sortNewestFirst(similarityRuns)[0] ?? null,
      ),
  }
}

describe('getDashboardData', () => {
  it('returns Feed counts (total, active, disabled), total Article count, Feeds list, and recent Fetch Runs', async () => {
    const feeds: DashboardFeedItem[] = [
      makeFeedItem({ id: 1, title: 'Active Feed', isActive: true }),
      makeFeedItem({
        id: 2,
        title: 'Disabled Feed',
        url: 'https://disabled.example.com/rss.xml',
        isActive: false,
        lastFetchedAt: null,
      }),
    ]
    const recentFetchRuns: FetchRunHistoryItem[] = [
      makeFetchRun({ id: 201, feedId: 1, status: 'success', addedCount: 5 }),
      makeFetchRun({
        id: 200,
        feedId: 2,
        feedTitle: 'Disabled Feed',
        status: 'error',
        trigger: 'cron',
        addedCount: 0,
        skippedCount: 0,
        errorMessage: 'HTTP 503 Service Unavailable',
      }),
    ]

    const repo: DashboardRepository = {
      getFeedCounts: vi.fn().mockResolvedValue({
        total: 2,
        active: 1,
        disabled: 1,
      }),
      getArticleCount: vi.fn().mockResolvedValue(42),
      getArticleSaranStatusCounts: vi.fn().mockResolvedValue({
        pending: 10,
        completed: 25,
        no_problem: 5,
        error: 2,
      }),
      getSaranCounts: vi.fn().mockResolvedValue({ generated: 70, manual: 17 }),
      listFeeds: vi.fn().mockResolvedValue(feeds),
      listRecentFetchRuns: vi.fn().mockResolvedValue(recentFetchRuns),
      getLatestTopicRunNotebook: vi.fn().mockResolvedValue(null),
      getLatestSimilarityRunNotebook: vi.fn().mockResolvedValue(null),
    }

    const result = await getDashboardData({ repo })

    expect(repo.listRecentFetchRuns).toHaveBeenCalledWith(
      RECENT_FETCH_RUNS_LIMIT,
    )
    expect(result).toEqual({
      metrics: {
        feeds: {
          total: 2,
          active: 1,
          disabled: 1,
        },
        articles: {
          total: 42,
          byStatus: {
            pending: 10,
            completed: 25,
            no_problem: 5,
            error: 2,
          },
        },
        saran: {
          generated: 70,
          manual: 17,
        },
      },
      feeds,
      recentFetchRuns,
      lastUsedNotebooks: { topic: null, similarity: null },
    })
  })

  it('returns zeroed metrics and empty lists when the workspace has no data', async () => {
    const repo: DashboardRepository = {
      getFeedCounts: vi.fn().mockResolvedValue({
        total: 0,
        active: 0,
        disabled: 0,
      }),
      getArticleCount: vi.fn().mockResolvedValue(0),
      getArticleSaranStatusCounts: vi.fn().mockResolvedValue({
        pending: 0,
        completed: 0,
        no_problem: 0,
        error: 0,
      }),
      getSaranCounts: vi.fn().mockResolvedValue({ generated: 0, manual: 0 }),
      listFeeds: vi.fn().mockResolvedValue([]),
      listRecentFetchRuns: vi.fn().mockResolvedValue([]),
      getLatestTopicRunNotebook: vi.fn().mockResolvedValue(null),
      getLatestSimilarityRunNotebook: vi.fn().mockResolvedValue(null),
    }

    const result = await getDashboardData({ repo })

    expect(result).toEqual({
      metrics: {
        feeds: {
          total: 0,
          active: 0,
          disabled: 0,
        },
        articles: {
          total: 0,
          byStatus: {
            pending: 0,
            completed: 0,
            no_problem: 0,
            error: 0,
          },
        },
        saran: {
          generated: 0,
          manual: 0,
        },
      },
      feeds: [],
      recentFetchRuns: [],
      lastUsedNotebooks: { topic: null, similarity: null },
    })
  })

  it('passes through each Feed latest Fetch Run including none, independent of recent Fetch Runs', async () => {
    const feeds: DashboardFeedItem[] = [
      makeFeedItem({
        id: 1,
        title: 'Fetched Feed',
        latestFetchRun: {
          status: 'success',
          trigger: 'cron',
          errorMessage: null,
        },
      }),
      makeFeedItem({
        id: 2,
        title: 'Never Fetched Feed',
        lastFetchedAt: null,
        latestFetchRun: null,
      }),
      makeFeedItem({
        id: 3,
        title: 'Failed Feed',
        latestFetchRun: {
          status: 'error',
          trigger: 'manual',
          errorMessage: 'HTTP 500 Internal Server Error',
        },
      }),
    ]
    const recentFetchRuns = [
      makeFetchRun({
        id: 201,
        feedId: 1,
        feedTitle: 'Fetched Feed',
        status: 'success',
        trigger: 'cron',
      }),
    ]

    const repo: DashboardRepository = {
      getFeedCounts: vi.fn().mockResolvedValue({
        total: 3,
        active: 2,
        disabled: 1,
      }),
      getArticleCount: vi.fn().mockResolvedValue(10),
      getArticleSaranStatusCounts: vi.fn().mockResolvedValue({
        pending: 10,
        completed: 0,
        no_problem: 0,
        error: 0,
      }),
      getSaranCounts: vi.fn().mockResolvedValue({ generated: 0, manual: 0 }),
      listFeeds: vi.fn().mockResolvedValue(feeds),
      listRecentFetchRuns: vi.fn().mockResolvedValue(recentFetchRuns),
      getLatestTopicRunNotebook: vi.fn().mockResolvedValue(null),
      getLatestSimilarityRunNotebook: vi.fn().mockResolvedValue(null),
    }

    const result = await getDashboardData({ repo })

    expect(result.feeds).toEqual(feeds)
    expect(result.recentFetchRuns).toEqual(recentFetchRuns)
    expect(repo.listRecentFetchRuns).toHaveBeenCalledWith(
      RECENT_FETCH_RUNS_LIMIT,
    )
  })

  it('respects a custom recentLimit when provided', async () => {
    const repo: DashboardRepository = {
      getFeedCounts: vi.fn().mockResolvedValue({
        total: 1,
        active: 1,
        disabled: 0,
      }),
      getArticleCount: vi.fn().mockResolvedValue(3),
      getArticleSaranStatusCounts: vi.fn().mockResolvedValue({
        pending: 3,
        completed: 0,
        no_problem: 0,
        error: 0,
      }),
      getSaranCounts: vi.fn().mockResolvedValue({ generated: 0, manual: 0 }),
      listFeeds: vi.fn().mockResolvedValue([makeFeedItem()]),
      listRecentFetchRuns: vi.fn().mockResolvedValue([]),
      getLatestTopicRunNotebook: vi.fn().mockResolvedValue(null),
      getLatestSimilarityRunNotebook: vi.fn().mockResolvedValue(null),
    }

    await getDashboardData({ repo, recentLimit: 5 })

    expect(repo.listRecentFetchRuns).toHaveBeenCalledWith(5)
  })

  it('includes the newest Topic Run and Similarity Run Notebooks in the single dashboard payload', async () => {
    const latestTopicRunNotebook: LatestRunNotebook = {
      id: 12,
      notebook: 'Pemodelan_Topik_Saran_v2_Basa_DB.ipynb',
      notebookUrl: 'https://colab.research.google.com/drive/topic-v2',
      createdAt: new Date('2026-03-15T10:30:00.000Z'),
    }
    const latestSimilarityRunNotebook: LatestRunNotebook = {
      id: 34,
      notebook: 'Pemetaan_Author_Topic_v10_qwen.ipynb',
      notebookUrl: 'https://colab.research.google.com/drive/similarity-v10',
      createdAt: new Date('2026-03-16T08:00:00.000Z'),
    }
    const repo: DashboardRepository = {
      ...makeInMemoryDashboardRepository(),
      getLatestTopicRunNotebook: vi
        .fn()
        .mockResolvedValue(latestTopicRunNotebook),
      getLatestSimilarityRunNotebook: vi
        .fn()
        .mockResolvedValue(latestSimilarityRunNotebook),
    }

    const result = await getDashboardData({ repo })

    expect(repo.getLatestTopicRunNotebook).toHaveBeenCalledTimes(1)
    expect(repo.getLatestSimilarityRunNotebook).toHaveBeenCalledTimes(1)
    expect(result.lastUsedNotebooks).toEqual({
      topic: latestTopicRunNotebook,
      similarity: latestSimilarityRunNotebook,
    })
  })

  it('selects the newest Topic Run by creation time with id as tie-break', async () => {
    const repo = makeInMemoryDashboardRepository({
      topicRuns: [
        {
          id: 20,
          notebook: 'higher-id-but-older.ipynb',
          notebookUrl: 'https://example.com/older',
          createdAt: new Date('2026-03-10T00:00:00.000Z'),
        },
        {
          id: 11,
          notebook: 'same-timestamp-lower-id.ipynb',
          notebookUrl: 'https://example.com/lower-id',
          createdAt: new Date('2026-03-15T10:30:00.000Z'),
        },
        {
          id: 12,
          notebook: 'same-timestamp-higher-id.ipynb',
          notebookUrl: 'https://example.com/higher-id',
          createdAt: new Date('2026-03-15T10:30:00.000Z'),
        },
        {
          id: 10,
          notebook: 'oldest.ipynb',
          notebookUrl: '',
          createdAt: new Date('2026-03-01T00:00:00.000Z'),
        },
      ],
    })

    const result = await getDashboardData({ repo })

    expect(result.lastUsedNotebooks).toEqual({
      topic: {
        id: 12,
        notebook: 'same-timestamp-higher-id.ipynb',
        notebookUrl: 'https://example.com/higher-id',
        createdAt: new Date('2026-03-15T10:30:00.000Z'),
      },
      similarity: null,
    })
  })

  it('preserves empty notebook and notebookUrl values on the newest Topic Run', async () => {
    const repo = makeInMemoryDashboardRepository({
      topicRuns: [
        {
          id: 7,
          notebook: 'older-named.ipynb',
          notebookUrl: 'https://example.com/older-named',
          createdAt: new Date('2026-03-01T00:00:00.000Z'),
        },
        {
          id: 8,
          notebook: '',
          notebookUrl: '',
          createdAt: new Date('2026-03-15T10:30:00.000Z'),
        },
      ],
    })

    const result = await getDashboardData({ repo })

    expect(result.lastUsedNotebooks).toEqual({
      topic: {
        id: 8,
        notebook: '',
        notebookUrl: '',
        createdAt: new Date('2026-03-15T10:30:00.000Z'),
      },
      similarity: null,
    })
  })

  it('returns null for the newest Topic Run Notebook when no Topic Runs exist', async () => {
    const repo = makeInMemoryDashboardRepository({
      similarityRuns: [
        {
          id: 3,
          notebook: 'Pemetaan_Author_Topic_v10_qwen.ipynb',
          notebookUrl: 'https://example.com/similarity',
          createdAt: new Date('2026-03-15T10:30:00.000Z'),
        },
      ],
    })

    const result = await getDashboardData({ repo })

    expect(result.lastUsedNotebooks).toEqual({
      topic: null,
      similarity: {
        id: 3,
        notebook: 'Pemetaan_Author_Topic_v10_qwen.ipynb',
        notebookUrl: 'https://example.com/similarity',
        createdAt: new Date('2026-03-15T10:30:00.000Z'),
      },
    })
  })

  it('selects the newest Similarity Run by creation time with id as tie-break alongside Topic Runs', async () => {
    const repo = makeInMemoryDashboardRepository({
      topicRuns: [
        {
          id: 5,
          notebook: 'topic-modeling.ipynb',
          notebookUrl: 'https://example.com/topic',
          createdAt: new Date('2026-03-15T10:30:00.000Z'),
        },
      ],
      similarityRuns: [
        {
          id: 40,
          notebook: 'higher-id-but-older.ipynb',
          notebookUrl: 'https://example.com/older',
          createdAt: new Date('2026-03-10T00:00:00.000Z'),
        },
        {
          id: 31,
          notebook: 'same-timestamp-lower-id.ipynb',
          notebookUrl: 'https://example.com/lower-id',
          createdAt: new Date('2026-03-15T10:30:00.000Z'),
        },
        {
          id: 32,
          notebook: 'same-timestamp-higher-id.ipynb',
          notebookUrl: 'https://example.com/higher-id',
          createdAt: new Date('2026-03-15T10:30:00.000Z'),
        },
        {
          id: 30,
          notebook: 'oldest.ipynb',
          notebookUrl: '',
          createdAt: new Date('2026-03-01T00:00:00.000Z'),
        },
      ],
    })

    const result = await getDashboardData({ repo })

    expect(result.lastUsedNotebooks).toEqual({
      topic: {
        id: 5,
        notebook: 'topic-modeling.ipynb',
        notebookUrl: 'https://example.com/topic',
        createdAt: new Date('2026-03-15T10:30:00.000Z'),
      },
      similarity: {
        id: 32,
        notebook: 'same-timestamp-higher-id.ipynb',
        notebookUrl: 'https://example.com/higher-id',
        createdAt: new Date('2026-03-15T10:30:00.000Z'),
      },
    })
  })

  it('preserves empty notebook and notebookUrl values on the newest Similarity Run', async () => {
    const repo = makeInMemoryDashboardRepository({
      topicRuns: [
        {
          id: 5,
          notebook: 'topic-modeling.ipynb',
          notebookUrl: 'https://example.com/topic',
          createdAt: new Date('2026-03-14T00:00:00.000Z'),
        },
      ],
      similarityRuns: [
        {
          id: 17,
          notebook: 'older-named.ipynb',
          notebookUrl: 'https://example.com/older-named',
          createdAt: new Date('2026-03-01T00:00:00.000Z'),
        },
        {
          id: 18,
          notebook: '',
          notebookUrl: '',
          createdAt: new Date('2026-03-15T10:30:00.000Z'),
        },
      ],
    })

    const result = await getDashboardData({ repo })

    expect(result.lastUsedNotebooks).toEqual({
      topic: {
        id: 5,
        notebook: 'topic-modeling.ipynb',
        notebookUrl: 'https://example.com/topic',
        createdAt: new Date('2026-03-14T00:00:00.000Z'),
      },
      similarity: {
        id: 18,
        notebook: '',
        notebookUrl: '',
        createdAt: new Date('2026-03-15T10:30:00.000Z'),
      },
    })
  })

  it('returns null for the newest Similarity Run Notebook when no Similarity Runs exist', async () => {
    const repo = makeInMemoryDashboardRepository({
      topicRuns: [
        {
          id: 7,
          notebook: 'topic-modeling.ipynb',
          notebookUrl: 'https://example.com/topic',
          createdAt: new Date('2026-03-15T10:30:00.000Z'),
        },
      ],
    })

    const result = await getDashboardData({ repo })

    expect(result.lastUsedNotebooks).toEqual({
      topic: {
        id: 7,
        notebook: 'topic-modeling.ipynb',
        notebookUrl: 'https://example.com/topic',
        createdAt: new Date('2026-03-15T10:30:00.000Z'),
      },
      similarity: null,
    })
  })
})
