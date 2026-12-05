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
    expect(final).toEqual({
      status: 'completed',
      total: 3,
      processed: 3,
      completedCount: 1,
      noProblemCount: 1,
      errorCount: 1,
      remainingCount: 0,
      currentArticleId: null,
      rateLimitMessage: null,
    })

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
    expect(final).toEqual({
      status: 'completed',
      total: 3,
      processed: 2,
      completedCount: 1,
      noProblemCount: 1,
      errorCount: 0,
      remainingCount: 1,
      currentArticleId: null,
      rateLimitMessage: null,
    })
  })

  it('handles empty articleIds without sleeping or invoking generator', async () => {
    const generate = vi.fn()
    const sleep = vi.fn()

    const final = await fanoutGenerateSaran([], generate, { sleep })

    expect(generate).not.toHaveBeenCalled()
    expect(sleep).not.toHaveBeenCalled()
    expect(final).toEqual({
      status: 'completed',
      total: 0,
      processed: 0,
      completedCount: 0,
      noProblemCount: 0,
      errorCount: 0,
      remainingCount: 0,
      currentArticleId: null,
      rateLimitMessage: null,
    })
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
    expect(final).toEqual({
      status: 'stopped',
      total: 3,
      processed: 1,
      completedCount: 1,
      noProblemCount: 0,
      errorCount: 0,
      remainingCount: 2,
      currentArticleId: null,
      rateLimitMessage: null,
    })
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
      expect(final).toEqual({
        status: 'stopped',
        total: 3,
        processed: 1,
        completedCount: 0,
        noProblemCount: 1,
        errorCount: 0,
        remainingCount: 2,
        currentArticleId: null,
        rateLimitMessage: null,
      })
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
    expect(final).toEqual({
      status: 'stopped',
      total: 2,
      processed: 0,
      completedCount: 0,
      noProblemCount: 0,
      errorCount: 0,
      remainingCount: 2,
      currentArticleId: null,
      rateLimitMessage: null,
    })
  })
})
