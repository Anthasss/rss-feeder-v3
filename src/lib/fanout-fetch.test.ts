import { describe, expect, it, vi } from 'vitest'
import type { CollectFeedResult } from '@/server/collect-core'
import {
  DEFAULT_FANOUT_CONCURRENCY,
  fanoutFetchFeeds,
  selectBulkProgressItems,
  type FanoutFeedTarget,
  type FeedFetchProgress,
} from './fanout-fetch'

function makeCollectResult(
  feedId: number,
  overrides: Partial<CollectFeedResult> = {},
): CollectFeedResult {
  const now = new Date('2026-03-20T12:00:00.000Z')
  return {
    feedId,
    status: 'success',
    trigger: 'manual',
    fetchRun: {
      id: feedId * 10,
      feedId,
      status: 'success',
      trigger: 'manual',
      startedAt: now,
      finishedAt: now,
      durationMs: 120,
      addedCount: 2,
      skippedCount: 1,
      errorMessage: null,
    },
    addedCount: 2,
    skippedCount: 1,
    errorMessage: null,
    lastFetchedAt: now,
    ...overrides,
  }
}

describe('fanoutFetchFeeds', () => {
  it('skips disabled Feeds and only fetches active Feeds', async () => {
    const feeds: FanoutFeedTarget[] = [
      { id: 1, title: 'Active One', isActive: true },
      { id: 2, title: 'Disabled Two', isActive: false },
      { id: 3, title: 'Active Three', isActive: true },
    ]

    const collectFeed = vi.fn(async (feedId: number) =>
      makeCollectResult(feedId, { addedCount: 3, skippedCount: 0 }),
    )

    const summary = await fanoutFetchFeeds(feeds, collectFeed)

    expect(collectFeed).toHaveBeenCalledTimes(2)
    expect(collectFeed).toHaveBeenCalledWith(1)
    expect(collectFeed).toHaveBeenCalledWith(3)
    expect(collectFeed).not.toHaveBeenCalledWith(2)
    expect(summary.results).toHaveLength(2)
    expect(summary.succeededCount).toBe(2)
    expect(summary.failedCount).toBe(0)
    expect(summary.totalAdded).toBe(6)
    expect(summary.totalSkipped).toBe(0)
  })

  it('bounds concurrent requests to the configured concurrency limit', async () => {
    const feeds: FanoutFeedTarget[] = Array.from({ length: 8 }, (_, index) => ({
      id: index + 1,
      title: `Feed ${index + 1}`,
      isActive: true,
    }))

    let inFlight = 0
    let maxInFlight = 0
    const resolvers: Array<() => void> = []

    const collectFeed = vi.fn(
      (feedId: number) =>
        new Promise<CollectFeedResult>((resolve) => {
          inFlight += 1
          maxInFlight = Math.max(maxInFlight, inFlight)
          resolvers.push(() => {
            inFlight -= 1
            resolve(makeCollectResult(feedId))
          })
        }),
    )

    const runPromise = fanoutFetchFeeds(feeds, collectFeed, { concurrency: 3 })

    // Wait for initial batch of 3 to be in flight
    await vi.waitFor(() => {
      expect(collectFeed).toHaveBeenCalledTimes(3)
    })
    expect(maxInFlight).toBe(3)
    expect(inFlight).toBe(3)

    // Resolve all tasks as they are queued
    while (resolvers.length > 0 || collectFeed.mock.calls.length < 8) {
      const next = resolvers.shift()
      if (next) {
        next()
      }
      await Promise.resolve()
    }

    const summary = await runPromise
    expect(maxInFlight).toBe(3)
    expect(summary.succeededCount).toBe(8)
  })

  it('uses a default concurrency between 3 and 5', () => {
    expect(DEFAULT_FANOUT_CONCURRENCY).toBeGreaterThanOrEqual(3)
    expect(DEFAULT_FANOUT_CONCURRENCY).toBeLessThanOrEqual(5)
  })

  it('reports live per-Feed progress transitions and handles both error results and rejected calls', async () => {
    const feeds: FanoutFeedTarget[] = [
      { id: 1, title: 'Good Feed', isActive: true },
      { id: 2, title: 'Error Result Feed', isActive: true },
      { id: 3, title: 'Throwing Feed', isActive: true },
    ]

    const snapshots: Array<Record<number, FeedFetchProgress>> = []

    const collectFeed = vi.fn(async (feedId: number) => {
      if (feedId === 1) {
        return makeCollectResult(1, { addedCount: 4, skippedCount: 2 })
      }
      if (feedId === 2) {
        return makeCollectResult(2, {
          status: 'error',
          addedCount: 0,
          skippedCount: 0,
          errorMessage: 'HTTP 502 Bad Gateway',
          lastFetchedAt: null,
        })
      }
      throw new Error('Network connection lost')
    })

    const summary = await fanoutFetchFeeds(feeds, collectFeed, {
      concurrency: 1,
      onProgress: (progressById) => {
        snapshots.push(structuredClone(progressById))
      },
    })

    // Initial snapshot should mark all active feeds as pending
    expect(snapshots[0][1].status).toBe('pending')
    expect(snapshots[0][2].status).toBe('pending')
    expect(snapshots[0][3].status).toBe('pending')

    // Should have observed fetching states before completion
    expect(snapshots.some((snap) => snap[1].status === 'fetching')).toBe(true)
    expect(snapshots.some((snap) => snap[2].status === 'fetching')).toBe(true)
    expect(snapshots.some((snap) => snap[3].status === 'fetching')).toBe(true)

    expect(summary.succeededCount).toBe(1)
    expect(summary.failedCount).toBe(2)
    expect(summary.totalAdded).toBe(4)
    expect(summary.totalSkipped).toBe(2)

    const byId = Object.fromEntries(summary.results.map((r) => [r.feedId, r]))
    expect(byId[1]).toMatchObject({
      feedId: 1,
      status: 'succeeded',
      addedCount: 4,
      skippedCount: 2,
    })
    expect(byId[2]).toMatchObject({
      feedId: 2,
      status: 'failed',
      errorMessage: 'HTTP 502 Bad Gateway',
    })
    expect(byId[3]).toMatchObject({
      feedId: 3,
      status: 'failed',
      errorMessage: 'Network connection lost',
    })
  })
})

describe('selectBulkProgressItems', () => {
  it('returns progress items in bulkFeedIds order and skips missing entries', () => {
    const first: FeedFetchProgress = {
      feedId: 10,
      feedTitle: 'First Feed',
      status: 'succeeded',
      addedCount: 3,
      skippedCount: 1,
      errorMessage: null,
      lastFetchedAt: null,
    }
    const second: FeedFetchProgress = {
      feedId: 20,
      feedTitle: 'Second Feed',
      status: 'fetching',
      addedCount: 0,
      skippedCount: 0,
      errorMessage: null,
      lastFetchedAt: null,
    }

    const result = selectBulkProgressItems([20, 99, 10], {
      10: first,
      20: second,
    })

    expect(result).toEqual([second, first])
  })

  it('returns an empty array when bulkFeedIds is empty', () => {
    expect(selectBulkProgressItems([], {})).toEqual([])
  })
})
