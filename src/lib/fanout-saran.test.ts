import { describe, expect, it, vi } from 'vitest'
import type { GenerateArticleSaranResult } from '@/server/saran-core'
import {
  DEFAULT_SARAN_PACING_MS,
  fanoutGenerateSaran,
  type SaranBatchProgress,
} from './fanout-saran'

function makeSaranResult(
  articleId: number,
  status: 'completed' | 'no_problem' = 'completed',
): GenerateArticleSaranResult {
  return {
    articleId,
    status,
    saran: [],
    error: null,
    processedAt: new Date('2026-12-02T00:00:00.000Z'),
  }
}

function makeProgress(
  overrides: Partial<SaranBatchProgress> = {},
): SaranBatchProgress {
  return {
    status: 'completed',
    total: 0,
    processed: 0,
    completedCount: 0,
    noProblemCount: 0,
    errorCount: 0,
    remainingCount: 0,
    currentArticleId: null,
    rateLimitMessage: null,
    ...overrides,
  }
}

describe('fanoutGenerateSaran', () => {
  it('uses ~4.3s default pacing to stay under 14 RPM', () => {
    expect(DEFAULT_SARAN_PACING_MS).toBeGreaterThanOrEqual(4200)
    expect(DEFAULT_SARAN_PACING_MS).toBeLessThanOrEqual(4500)
  })

  it('processes Articles sequentially with pacing between calls and reports live counts', async () => {
    const order: number[] = []
    const sleepCalls: number[] = []
    const snapshots: SaranBatchProgress[] = []

    const generate = vi.fn(async (articleId: number) => {
      order.push(articleId)
      if (articleId === 10) return makeSaranResult(10, 'completed')
      if (articleId === 20) return makeSaranResult(20, 'no_problem')
      throw new Error('Scrape failed')
    })

    const sleep = vi.fn(async (ms: number) => {
      sleepCalls.push(ms)
    })

    const final = await fanoutGenerateSaran([10, 20, 30], generate, {
      sleep,
      onProgress: (p) => snapshots.push({ ...p }),
    })

    expect(order).toEqual([10, 20, 30])
    expect(sleepCalls).toEqual([DEFAULT_SARAN_PACING_MS, DEFAULT_SARAN_PACING_MS])
    expect(final).toEqual(
      makeProgress({
        total: 3,
        processed: 3,
        completedCount: 1,
        noProblemCount: 1,
        errorCount: 1,
      }),
    )

    expect(snapshots[0]).toMatchObject({
      status: 'running',
      total: 3,
      processed: 0,
      currentArticleId: 10,
    })
    expect(snapshots.at(-1)).toEqual(final)
  })

  it('stops immediately on 429 RESOURCE_EXHAUSTED, preserving processed counts and leaving remaining pending', async () => {
    const order: number[] = []
    const sleep = vi.fn(async () => {})

    const generate = vi.fn(async (articleId: number) => {
      order.push(articleId)
      if (articleId === 1) return makeSaranResult(1, 'completed')
      if (articleId === 2) {
        throw new Error('429 RESOURCE_EXHAUSTED: Quota exceeded')
      }
      return makeSaranResult(articleId, 'completed')
    })

    const final = await fanoutGenerateSaran([1, 2, 3, 4], generate, { sleep })

    expect(order).toEqual([1, 2])
    expect(sleep).toHaveBeenCalledTimes(1)
    expect(final.status).toBe('paused_rate_limit')
    expect(final.total).toBe(4)
    expect(final.processed).toBe(1)
    expect(final.completedCount).toBe(1)
    expect(final.noProblemCount).toBe(0)
    expect(final.errorCount).toBe(0)
    expect(final.remainingCount).toBe(3)
    expect(final.currentArticleId).toBeNull()
    expect(final.rateLimitMessage).toMatch(/429|rate limit/i)
  })

  it('continues processing subsequent Articles on 503 UNAVAILABLE without incrementing errorCount or pausing the batch', async () => {
    const order: number[] = []
    const sleep = vi.fn(async () => {})

    const generate = vi.fn(async (articleId: number) => {
      order.push(articleId)
      if (articleId === 1) return makeSaranResult(1, 'completed')
      if (articleId === 2) {
        throw new Error('503 UNAVAILABLE: model overloaded')
      }
      return makeSaranResult(articleId, 'no_problem')
    })

    const final = await fanoutGenerateSaran([1, 2, 3], generate, { sleep })

    expect(order).toEqual([1, 2, 3])
    expect(sleep).toHaveBeenCalledTimes(2)
    expect(final).toEqual(
      makeProgress({
        total: 3,
        processed: 2,
        completedCount: 1,
        noProblemCount: 1,
        remainingCount: 1,
      }),
    )
  })

  it('handles empty articleIds without sleeping or invoking generator', async () => {
    const generate = vi.fn()
    const sleep = vi.fn()

    const final = await fanoutGenerateSaran([], generate, { sleep })

    expect(generate).not.toHaveBeenCalled()
    expect(sleep).not.toHaveBeenCalled()
    expect(final).toEqual(makeProgress())
  })

  it('finishes an in-flight Article request cleanly when aborted, then stops without sleeping or processing remaining Articles', async () => {
    const controller = new AbortController()
    const order: number[] = []
    const sleep = vi.fn(async () => {})
    const onArticleDone = vi.fn()

    let resolveFirst!: (value: GenerateArticleSaranResult) => void
    const generate = vi.fn((articleId: number) => {
      order.push(articleId)
      if (articleId === 10) {
        return new Promise<GenerateArticleSaranResult>((resolve) => {
          resolveFirst = resolve
        })
      }
      return Promise.resolve(makeSaranResult(articleId, 'completed'))
    })

    const runPromise = fanoutGenerateSaran([10, 20, 30], generate, {
      sleep,
      signal: controller.signal,
      onArticleDone,
    })

    // Abort while article 10 is in-flight
    controller.abort()
    resolveFirst(makeSaranResult(10, 'completed'))

    const final = await runPromise

    expect(order).toEqual([10])
    expect(sleep).not.toHaveBeenCalled()
    expect(onArticleDone).toHaveBeenCalledTimes(1)
    expect(final).toEqual(
      makeProgress({
        status: 'stopped',
        total: 3,
        processed: 1,
        completedCount: 1,
        remainingCount: 2,
      }),
    )
  })

  it('cancels the between-request pacing delay immediately when aborted', async () => {
    vi.useFakeTimers()
    try {
      const controller = new AbortController()
      const order: number[] = []

      const generate = vi.fn(async (articleId: number) => {
        order.push(articleId)
        return makeSaranResult(articleId, 'no_problem')
      })

      const runPromise = fanoutGenerateSaran([10, 20, 30], generate, {
        pacingMs: DEFAULT_SARAN_PACING_MS,
        signal: controller.signal,
      })

      // Flush microtasks so article 10 completes and runner enters defaultSleep(4300)
      await Promise.resolve()
      await Promise.resolve()
      expect(order).toEqual([10])

      // Abort during pacing delay without advancing the 4.3s timer
      controller.abort()
      const final = await runPromise

      expect(order).toEqual([10])
      expect(final).toEqual(
        makeProgress({
          status: 'stopped',
          total: 3,
          processed: 1,
          noProblemCount: 1,
          remainingCount: 2,
        }),
      )
    } finally {
      vi.useRealTimers()
    }
  })

  it('stops immediately without invoking generator if signal is already aborted', async () => {
    const controller = new AbortController()
    controller.abort()

    const generate = vi.fn()
    const sleep = vi.fn()

    const final = await fanoutGenerateSaran([10, 20], generate, {
      sleep,
      signal: controller.signal,
    })

    expect(generate).not.toHaveBeenCalled()
    expect(sleep).not.toHaveBeenCalled()
    expect(final).toEqual(
      makeProgress({
        status: 'stopped',
        total: 2,
        remainingCount: 2,
      }),
    )
  })

  it('retries a 503-failing Article after re-listing and counts the successful retry', async () => {
    const order: number[] = []
    const sleepCalls: number[] = []
    const listPendingArticleIds = vi.fn().mockResolvedValue([2])

    const generate = vi.fn(async (articleId: number) => {
      order.push(articleId)
      if (articleId === 2 && order.filter((id) => id === 2).length === 1) {
        throw new Error('503 UNAVAILABLE: model overloaded')
      }
      return makeSaranResult(articleId, 'completed')
    })

    const final = await fanoutGenerateSaran([1, 2], generate, {
      sleep: async (ms) => {
        sleepCalls.push(ms)
      },
      listPendingArticleIds,
    })

    expect(order).toEqual([1, 2, 2])
    expect(listPendingArticleIds).toHaveBeenCalledTimes(1)
    expect(sleepCalls).toEqual([
      DEFAULT_SARAN_PACING_MS,
      DEFAULT_SARAN_PACING_MS,
    ])
    expect(final).toEqual(
      makeProgress({ total: 2, processed: 2, completedCount: 2 }),
    )
  })

  it('counts an Article that keeps returning 503 in error exactly once and keeps the total fixed', async () => {
    const listPendingArticleIds = vi.fn().mockResolvedValue([2])
    const generate = vi.fn(async (articleId: number) => {
      if (articleId === 2) {
        throw new Error('503 UNAVAILABLE: model overloaded')
      }
      return makeSaranResult(articleId, 'completed')
    })

    const final = await fanoutGenerateSaran([1, 2], generate, {
      sleep: async () => {},
      listPendingArticleIds,
    })

    expect(generate).toHaveBeenCalledTimes(3)
    expect(generate.mock.calls.filter(([id]) => id === 2)).toHaveLength(2)
    expect(final).toEqual(
      makeProgress({ total: 2, processed: 2, completedCount: 1, errorCount: 1 }),
    )
    // The capped Article closes exactly one segment, so the segments still add
    // up to the fixed total instead of leaving the bar short.
    expect(
      final.completedCount + final.noProblemCount + final.errorCount,
    ).toBe(final.total)
    expect(final.processed).toBe(final.total)
    expect(final.remainingCount).toBe(0)
  })

  it('counts a capped Article once even when the re-list repeats it', async () => {
    const listPendingArticleIds = vi.fn().mockResolvedValue([2, 2])
    const generate = vi.fn(async (articleId: number) => {
      if (articleId === 2) {
        throw new Error('503 UNAVAILABLE: model overloaded')
      }
      return makeSaranResult(articleId, 'completed')
    })

    const final = await fanoutGenerateSaran([2], generate, {
      sleep: async () => {},
      listPendingArticleIds,
    })

    expect(generate).toHaveBeenCalledTimes(2)
    expect(final).toEqual(
      makeProgress({ total: 1, processed: 1, errorCount: 1 }),
    )
  })

  it('closes every segment when several Articles exhaust their retry', async () => {
    const listPendingArticleIds = vi.fn().mockResolvedValue([2, 3])
    const generate = vi.fn(async (articleId: number) => {
      if (articleId === 2 || articleId === 3) {
        throw new Error('503 UNAVAILABLE: model overloaded')
      }
      return makeSaranResult(articleId, 'completed')
    })

    const final = await fanoutGenerateSaran([1, 2, 3], generate, {
      sleep: async () => {},
      listPendingArticleIds,
    })

    expect(final).toEqual(
      makeProgress({ total: 3, processed: 3, completedCount: 1, errorCount: 2 }),
    )
    expect(
      final.completedCount + final.noProblemCount + final.errorCount,
    ).toBe(final.total)
  })

  it('leaves a capped Article pending so a later run still picks it up', async () => {
    // Mirrors the database contract: a 503 never removes the Article from the
    // pending set, while a success does.
    const pending = new Set<number>([2])
    const listPendingArticleIds = vi.fn(async () => [...pending])
    const generate = vi.fn(async () => {
      throw new Error('503 UNAVAILABLE: model overloaded')
    })

    const first = await fanoutGenerateSaran([2], generate, {
      sleep: async () => {},
      listPendingArticleIds,
    })

    expect(first.errorCount).toBe(1)
    expect(pending.has(2)).toBe(true)

    const second = await fanoutGenerateSaran(
      await listPendingArticleIds(),
      generate,
      {
        sleep: async () => {},
        listPendingArticleIds,
      },
    )

    expect(second.total).toBe(1)
    expect(second.errorCount).toBe(1)
    expect(generate).toHaveBeenCalledTimes(4)
  })

  it('ignores re-listed pending Articles outside the original set', async () => {
    const order: number[] = []
    const listPendingArticleIds = vi.fn().mockResolvedValue([1, 99])

    const generate = vi.fn(async (articleId: number) => {
      order.push(articleId)
      if (articleId === 1 && order.filter((id) => id === 1).length === 1) {
        throw new Error('503 UNAVAILABLE: model overloaded')
      }
      return makeSaranResult(articleId, 'completed')
    })

    const final = await fanoutGenerateSaran([1], generate, {
      sleep: async () => {},
      listPendingArticleIds,
    })

    expect(order).toEqual([1, 1])
    expect(final).toEqual(
      makeProgress({ total: 1, processed: 1, completedCount: 1 }),
    )
  })

  it('pauses with the rate-limit message when the retry pass hits a rate limit, preserving earlier counts', async () => {
    const listPendingArticleIds = vi.fn().mockResolvedValue([3])
    const order: number[] = []
    const generate = vi.fn(async (articleId: number) => {
      order.push(articleId)
      if (articleId === 1) return makeSaranResult(1, 'completed')
      if (articleId === 2) return makeSaranResult(2, 'no_problem')
      if (order.filter((id) => id === 3).length === 1) {
        throw new Error('503 UNAVAILABLE: model overloaded')
      }
      throw new Error('429 RESOURCE_EXHAUSTED: Quota exceeded')
    })

    const final = await fanoutGenerateSaran([1, 2, 3], generate, {
      sleep: async () => {},
      listPendingArticleIds,
    })

    expect(order).toEqual([1, 2, 3, 3])
    expect(listPendingArticleIds).toHaveBeenCalledTimes(1)
    expect(final).toEqual(
      makeProgress({
        status: 'paused_rate_limit',
        total: 3,
        processed: 2,
        completedCount: 1,
        noProblemCount: 1,
        remainingCount: 1,
        rateLimitMessage:
          'Rate limit reached (429 RESOURCE_EXHAUSTED). Batch generation paused; already-saved Saran are preserved and remaining Articles remain pending.',
      }),
    )
  })

  it('stops without generating remaining retries when aborted during the retry pass, preserving earlier counts', async () => {
    const controller = new AbortController()
    const listPendingArticleIds = vi.fn().mockResolvedValue([3, 4])
    const order: number[] = []
    const generate = vi.fn(async (articleId: number) => {
      order.push(articleId)
      if (articleId === 1) return makeSaranResult(1, 'completed')
      if (articleId === 2) return makeSaranResult(2, 'no_problem')
      if (order.filter((id) => id === articleId).length === 1) {
        throw new Error('503 UNAVAILABLE: model overloaded')
      }
      if (articleId === 3) {
        controller.abort()
        return makeSaranResult(3, 'no_problem')
      }
      return makeSaranResult(articleId, 'completed')
    })

    const final = await fanoutGenerateSaran([1, 2, 3, 4], generate, {
      sleep: async () => {},
      signal: controller.signal,
      listPendingArticleIds,
    })

    // Article 4 is never retried after the abort.
    expect(order).toEqual([1, 2, 3, 4, 3])
    expect(generate).toHaveBeenCalledTimes(5)
    expect(listPendingArticleIds).toHaveBeenCalledTimes(1)
    expect(final).toEqual(
      makeProgress({
        status: 'stopped',
        total: 4,
        processed: 3,
        completedCount: 1,
        noProblemCount: 2,
        remainingCount: 1,
      }),
    )
  })

  it('settles an uncounted Article into error when the re-list throws', async () => {
    const listPendingArticleIds = vi
      .fn()
      .mockRejectedValue(new Error('pending list unavailable'))
    const generate = vi.fn(async (articleId: number) => {
      if (articleId === 2) {
        throw new Error('503 UNAVAILABLE: model overloaded')
      }
      return makeSaranResult(articleId, 'completed')
    })

    const final = await fanoutGenerateSaran([1, 2], generate, {
      sleep: async () => {},
      listPendingArticleIds,
    })

    // No retry is possible without the re-list, so the Article is closed out
    // for this run instead of leaving the bar short while reporting completed.
    expect(generate).toHaveBeenCalledTimes(2)
    expect(final.status).toBe('completed')
    expect(final.total).toBe(2)
    expect(final.processed).toBe(2)
    expect(final.completedCount).toBe(1)
    expect(final.errorCount).toBe(1)
    expect(final.remainingCount).toBe(0)
    expect(
      final.completedCount + final.noProblemCount + final.errorCount,
    ).toBe(final.total)
  })

  it('settles an uncounted Article into error when the re-list omits it', async () => {
    const listPendingArticleIds = vi.fn().mockResolvedValue([])
    const generate = vi.fn(async (articleId: number) => {
      if (articleId === 2) {
        throw new Error('503 UNAVAILABLE: model overloaded')
      }
      return makeSaranResult(articleId, 'completed')
    })

    const final = await fanoutGenerateSaran([1, 2], generate, {
      sleep: async () => {},
      listPendingArticleIds,
    })

    expect(generate).toHaveBeenCalledTimes(2)
    expect(final.status).toBe('completed')
    expect(final.errorCount).toBe(1)
    expect(final.processed).toBe(final.total)
    expect(
      final.completedCount + final.noProblemCount + final.errorCount,
    ).toBe(final.total)
  })

  it('ends normally when the re-list returns no pending Articles', async () => {
    const listPendingArticleIds = vi.fn().mockResolvedValue([])
    const generate = vi.fn(async (articleId: number) =>
      makeSaranResult(articleId, 'completed'),
    )

    const final = await fanoutGenerateSaran([1], generate, {
      sleep: async () => {},
      listPendingArticleIds,
    })

    expect(generate).toHaveBeenCalledTimes(1)
    expect(final).toEqual(
      makeProgress({ total: 1, processed: 1, completedCount: 1 }),
    )
  })

  it('does not re-list after a rate-limit pause in the first pass', async () => {
    const listPendingArticleIds = vi.fn().mockResolvedValue([1])
    const generate = vi.fn(async () => {
      throw new Error('429 RESOURCE_EXHAUSTED: Quota exceeded')
    })

    const final = await fanoutGenerateSaran([1, 2], generate, {
      sleep: async () => {},
      listPendingArticleIds,
    })

    expect(listPendingArticleIds).not.toHaveBeenCalled()
    expect(final.status).toBe('paused_rate_limit')
  })

  it('does not re-list when the first pass is aborted', async () => {
    const controller = new AbortController()
    const listPendingArticleIds = vi.fn().mockResolvedValue([2])
    const generate = vi.fn(async (articleId: number) => {
      if (articleId === 1) {
        controller.abort()
      }
      return makeSaranResult(articleId, 'completed')
    })

    const final = await fanoutGenerateSaran([1, 2], generate, {
      sleep: async () => {},
      signal: controller.signal,
      listPendingArticleIds,
    })

    expect(listPendingArticleIds).not.toHaveBeenCalled()
    expect(generate).toHaveBeenCalledTimes(1)
    expect(final.status).toBe('stopped')
  })
})
