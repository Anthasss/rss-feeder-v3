import { describe, expect, it } from 'vitest'
import type { Feed, FetchRun } from '@/db/schema'
import { FETCH_RUNS_PAGE_SIZE } from '@/lib/page-sizes'
import {
  HistoryValidationError,
  listFetchRuns,
  type FetchRunHistoryItem,
  type HistoryQueryFilters,
  type HistoryRepository,
} from './history-core'

function makeFeed(overrides: Partial<Feed> = {}): Feed {
  const now = new Date('2026-01-01T00:00:00.000Z')
  return {
    id: 1,
    url: 'https://example.com/feed.xml',
    title: 'Example Feed',
    description: null,
    siteUrl: null,
    isActive: true,
    lastFetchedAt: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  }
}

function makeFetchRun(overrides: Partial<FetchRun> = {}): FetchRun {
  const startedAt = new Date('2026-01-10T12:00:00.000Z')
  return {
    id: 1,
    feedId: 1,
    status: 'success',
    trigger: 'manual',
    startedAt,
    finishedAt: new Date(startedAt.getTime() + 150),
    durationMs: 150,
    addedCount: 3,
    skippedCount: 1,
    errorMessage: null,
    ...overrides,
  }
}

function createInMemoryHistoryRepo(
  initialFeeds: Feed[] = [],
  initialRuns: FetchRun[] = [],
): HistoryRepository {
  const feedMap = new Map(initialFeeds.map((f) => [f.id, f]))

  return {
    async listFetchRuns(filters: HistoryQueryFilters) {
      const filtered = initialRuns
        .filter((run) => {
          if (filters.query !== undefined) {
            const needle = filters.query.toLowerCase()
            const feedTitle = (
              feedMap.get(run.feedId)?.title ?? ''
            ).toLowerCase()
            const errMsg = (run.errorMessage ?? '').toLowerCase()
            if (!feedTitle.includes(needle) && !errMsg.includes(needle)) {
              return false
            }
          }
          if (filters.feedId !== undefined && run.feedId !== filters.feedId) {
            return false
          }
          if (filters.status !== undefined && run.status !== filters.status) {
            return false
          }
          if (filters.from !== undefined && run.startedAt < filters.from) {
            return false
          }
          if (filters.to !== undefined && run.startedAt > filters.to) {
            return false
          }
          return true
        })
        .sort((a, b) => {
          const timeDiff = b.startedAt.getTime() - a.startedAt.getTime()
          return timeDiff !== 0 ? timeDiff : b.id - a.id
        })

      const totalCount = filtered.length
      const slice = filtered.slice(filters.offset, filters.offset + filters.limit)
      const items: FetchRunHistoryItem[] = slice.map((run) => ({
        id: run.id,
        feedId: run.feedId,
        feedTitle: feedMap.get(run.feedId)?.title ?? 'Unknown Feed',
        status: run.status,
        trigger: run.trigger,
        startedAt: run.startedAt,
        finishedAt: run.finishedAt,
        durationMs: run.durationMs,
        addedCount: run.addedCount,
        skippedCount: run.skippedCount,
        errorMessage: run.errorMessage,
      }))

      return { items, totalCount }
    },
  }
}

describe('listFetchRuns', () => {
  it('returns Fetch Runs ordered newest-first with Feed title and run details', async () => {
    const feed1 = makeFeed({ id: 1, title: 'Tech News' })
    const feed2 = makeFeed({ id: 2, title: 'Science Daily' })

    const olderRun = makeFetchRun({
      id: 1,
      feedId: 1,
      status: 'success',
      trigger: 'cron',
      startedAt: new Date('2026-01-10T00:00:00.000Z'),
      durationMs: 210,
      addedCount: 5,
      skippedCount: 2,
      errorMessage: null,
    })

    const newerRun = makeFetchRun({
      id: 2,
      feedId: 2,
      status: 'error',
      trigger: 'manual',
      startedAt: new Date('2026-01-11T08:30:00.000Z'),
      durationMs: 8000,
      addedCount: 0,
      skippedCount: 0,
      errorMessage: 'Request timed out',
    })

    const repo = createInMemoryHistoryRepo([feed1, feed2], [olderRun, newerRun])
    const result = await listFetchRuns({}, { repo })

    expect(FETCH_RUNS_PAGE_SIZE).toBe(25)
    expect(result.totalCount).toBe(2)
    expect(result.page).toBe(1)
    expect(result.pageSize).toBe(25)
    expect(result.totalPages).toBe(1)
    expect(result.items).toHaveLength(2)

    expect(result.items[0]).toMatchObject({
      id: 2,
      feedId: 2,
      feedTitle: 'Science Daily',
      status: 'error',
      trigger: 'manual',
      startedAt: new Date('2026-01-11T08:30:00.000Z'),
      durationMs: 8000,
      addedCount: 0,
      skippedCount: 0,
      errorMessage: 'Request timed out',
    })

    expect(result.items[1]).toMatchObject({
      id: 1,
      feedId: 1,
      feedTitle: 'Tech News',
      status: 'success',
      trigger: 'cron',
      startedAt: new Date('2026-01-10T00:00:00.000Z'),
      durationMs: 210,
      addedCount: 5,
      skippedCount: 2,
      errorMessage: null,
    })
  })

  it('filters Fetch Runs by feedId and status', async () => {
    const feed1 = makeFeed({ id: 1, title: 'Tech News' })
    const feed2 = makeFeed({ id: 2, title: 'Science Daily' })

    const runs = [
      makeFetchRun({ id: 1, feedId: 1, status: 'success', startedAt: new Date('2026-01-10T01:00:00.000Z') }),
      makeFetchRun({ id: 2, feedId: 1, status: 'error', errorMessage: '500', startedAt: new Date('2026-01-10T02:00:00.000Z') }),
      makeFetchRun({ id: 3, feedId: 2, status: 'success', startedAt: new Date('2026-01-10T03:00:00.000Z') }),
      makeFetchRun({ id: 4, feedId: 2, status: 'error', errorMessage: '404', startedAt: new Date('2026-01-10T04:00:00.000Z') }),
    ]

    const repo = createInMemoryHistoryRepo([feed1, feed2], runs)

    const byFeed = await listFetchRuns({ feedId: 1 }, { repo })
    expect(byFeed.totalCount).toBe(2)
    expect(byFeed.items.map((r) => r.id)).toEqual([2, 1])

    const byStatus = await listFetchRuns({ status: 'error' }, { repo })
    expect(byStatus.totalCount).toBe(2)
    expect(byStatus.items.map((r) => r.id)).toEqual([4, 2])

    const combined = await listFetchRuns({ feedId: 2, status: 'success' }, { repo })
    expect(combined.totalCount).toBe(1)
    expect(combined.items.map((r) => r.id)).toEqual([3])
  })

  it('filters Fetch Runs by startedAt date range (from / to)', async () => {
    const feed = makeFeed({ id: 1, title: 'Tech News' })
    const runs = [
      makeFetchRun({ id: 1, feedId: 1, startedAt: new Date('2026-01-09T23:59:59.000Z') }),
      makeFetchRun({ id: 2, feedId: 1, startedAt: new Date('2026-01-10T00:00:00.000Z') }),
      makeFetchRun({ id: 3, feedId: 1, startedAt: new Date('2026-01-10T18:30:00.000Z') }),
      makeFetchRun({ id: 4, feedId: 1, startedAt: new Date('2026-01-11T12:00:00.000Z') }),
    ]

    const repo = createInMemoryHistoryRepo([feed], runs)

    const singleDay = await listFetchRuns(
      { from: '2026-01-10', to: '2026-01-10' },
      { repo },
    )
    expect(singleDay.totalCount).toBe(2)
    expect(singleDay.items.map((r) => r.id)).toEqual([2, 1])

    const exactRange = await listFetchRuns(
      {
        from: new Date('2026-01-10T12:00:00.000Z'),
        to: '2026-01-11T12:00:00.000Z',
      },
      { repo },
    )
    expect(exactRange.totalCount).toBe(2)
    expect(exactRange.items.map((r) => r.id)).toEqual([4, 3])
  })

  it('rejects invalid filter or page inputs with HistoryValidationError', async () => {
    const repo = createInMemoryHistoryRepo([], [])

    await expect(
      listFetchRuns({ from: 'not-a-date' }, { repo }),
    ).rejects.toThrow(HistoryValidationError)

    await expect(
      listFetchRuns({ to: 'not-a-date' }, { repo }),
    ).rejects.toThrow(HistoryValidationError)

    await expect(
      listFetchRuns({ feedId: 0 }, { repo }),
    ).rejects.toThrow(HistoryValidationError)

    await expect(
      listFetchRuns({ page: 0 }, { repo }),
    ).rejects.toThrow(HistoryValidationError)
  })

  it('paginates at 25 Fetch Runs per page with total count and page metadata', async () => {
    const feed = makeFeed({ id: 1, title: 'Tech News' })
    const runs = Array.from({ length: 30 }, (_, index) =>
      makeFetchRun({
        id: index + 1,
        feedId: 1,
        startedAt: new Date(Date.UTC(2026, 0, 1, 0, index, 0)),
      }),
    )

    const repo = createInMemoryHistoryRepo([feed], runs)

    const page1 = await listFetchRuns({ page: 1 }, { repo })
    expect(page1.totalCount).toBe(30)
    expect(page1.page).toBe(1)
    expect(page1.pageSize).toBe(25)
    expect(page1.totalPages).toBe(2)
    expect(page1.items).toHaveLength(25)
    expect(page1.items[0]?.id).toBe(30)
    expect(page1.items[24]?.id).toBe(6)

    const page2 = await listFetchRuns({ page: 2 }, { repo })
    expect(page2.totalCount).toBe(30)
    expect(page2.page).toBe(2)
    expect(page2.pageSize).toBe(25)
    expect(page2.totalPages).toBe(2)
    expect(page2.items).toHaveLength(5)
    expect(page2.items[0]?.id).toBe(5)
    expect(page2.items[4]?.id).toBe(1)
  })

  it('filters Fetch Runs by keyword query across Feed title and errorMessage', async () => {
    const feed1 = makeFeed({ id: 1, title: 'Tech News' })
    const feed2 = makeFeed({ id: 2, title: 'Design Weekly' })
    const runs = [
      makeFetchRun({ id: 1, feedId: 1, status: 'success', errorMessage: null }),
      makeFetchRun({
        id: 2,
        feedId: 2,
        status: 'error',
        errorMessage: 'HTTP 503 timeout',
      }),
    ]
    const repo = createInMemoryHistoryRepo([feed1, feed2], runs)

    const byFeedTitle = await listFetchRuns({ query: '  tech  ' }, { repo })
    expect(byFeedTitle.totalCount).toBe(1)
    expect(byFeedTitle.items[0]?.id).toBe(1)

    const byError = await listFetchRuns({ query: '503' }, { repo })
    expect(byError.totalCount).toBe(1)
    expect(byError.items[0]?.id).toBe(2)
  })
})
