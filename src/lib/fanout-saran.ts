import type { GenerateArticleSaranResult } from '@/server/saran-core'
import { isRateLimitError, isServiceUnavailableError } from './rate-limit'

/**
 * ~4.3s pacing keeps sequential requests safely under the Gemini Free Tier 15 RPM limit (~14 RPM).
 */
export const DEFAULT_SARAN_PACING_MS = 4300

/**
 * One initial attempt plus one retry after the batch drains its first queue.
 */
export const MAX_SARAN_ATTEMPTS_PER_ARTICLE = 2

type SaranBatchStatus =
  | 'idle'
  | 'running'
  | 'completed'
  | 'paused_rate_limit'
  | 'stopped'

export interface SaranBatchProgress {
  status: SaranBatchStatus
  total: number
  processed: number
  completedCount: number
  noProblemCount: number
  errorCount: number
  remainingCount: number
  currentArticleId: number | null
  rateLimitMessage: string | null
}

export type GenerateSaranInvoker = (
  articleId: number,
) => Promise<GenerateArticleSaranResult>

interface FanoutSaranOptions {
  pacingMs?: number
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>
  signal?: AbortSignal
  /**
   * Re-lists still-pending Article IDs once the initial queue drains. Retries
   * are limited to IDs from the original run that still have attempts left.
   * Omit to disable the retry pass (for example in bounded cron runs).
   */
  listPendingArticleIds?: () => Promise<number[]>
  onProgress?: (progress: SaranBatchProgress) => void
  onArticleDone?: (
    articleId: number,
    result: GenerateArticleSaranResult,
  ) => void
}

function defaultSleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.resolve()
  }

  return new Promise((resolve) => {
    const onAbort = () => {
      clearTimeout(timer)
      resolve()
    }

    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)

    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

export const IDLE_SARAN_BATCH_PROGRESS: SaranBatchProgress = {
  status: 'idle',
  total: 0,
  processed: 0,
  completedCount: 0,
  noProblemCount: 0,
  errorCount: 0,
  remainingCount: 0,
  currentArticleId: null,
  rateLimitMessage: null,
}

const RATE_LIMIT_PAUSED_MESSAGE =
  'Rate limit reached (429 RESOURCE_EXHAUSTED). Batch generation paused; already-saved Saran are preserved and remaining Articles remain pending.'

function emitProgress(
  progress: SaranBatchProgress,
  onProgress?: (progress: SaranBatchProgress) => void,
): void {
  onProgress?.({ ...progress })
}

function createRunningProgress(articleIds: number[]): SaranBatchProgress {
  return {
    status: 'running',
    total: articleIds.length,
    processed: 0,
    completedCount: 0,
    noProblemCount: 0,
    errorCount: 0,
    remainingCount: articleIds.length,
    currentArticleId: articleIds[0],
    rateLimitMessage: null,
  }
}

function stopIfAborted(
  progress: SaranBatchProgress,
  options: FanoutSaranOptions,
): SaranBatchProgress | null {
  if (!options.signal?.aborted) {
    return null
  }
  progress.status = 'stopped'
  progress.currentArticleId = null
  emitProgress(progress, options.onProgress)
  return { ...progress }
}

type ArticleOutcome = 'counted' | 'still_pending' | 'paused_rate_limit'

async function processFanoutArticle(
  articleId: number,
  progress: SaranBatchProgress,
  generateArticleSaran: GenerateSaranInvoker,
  options: FanoutSaranOptions,
  isLastAttempt: boolean,
): Promise<ArticleOutcome> {
  try {
    const result = await generateArticleSaran(articleId)
    if (result.status === 'no_problem') {
      progress.noProblemCount += 1
    } else {
      progress.completedCount += 1
    }
    progress.processed += 1
    progress.remainingCount = progress.total - progress.processed
    options.onArticleDone?.(articleId, result)
    emitProgress(progress, options.onProgress)
    return 'counted'
  } catch (error) {
    if (isRateLimitError(error)) {
      progress.status = 'paused_rate_limit'
      progress.currentArticleId = null
      progress.rateLimitMessage = RATE_LIMIT_PAUSED_MESSAGE
      emitProgress(progress, options.onProgress)
      return 'paused_rate_limit'
    }

    if (isServiceUnavailableError(error) && !isLastAttempt) {
      // The Article stays pending in the database; it may be retried once the
      // initial queue drains, but it is not counted yet.
      emitProgress(progress, options.onProgress)
      return 'still_pending'
    }

    // Non-503 errors, and a 503 on the final attempt, close this run's segment
    // for the Article. The 503 case is display-only: no status is written, so
    // the Article stays pending for the next run.
    progress.errorCount += 1
    progress.processed += 1
    progress.remainingCount = progress.total - progress.processed
    emitProgress(progress, options.onProgress)
    return 'counted'
  }
}

interface FanoutRunState {
  progress: SaranBatchProgress
  options: FanoutSaranOptions
  generateArticleSaran: GenerateSaranInvoker
  pacingMs: number
  sleep: (ms: number, signal?: AbortSignal) => Promise<void>
  attemptsById: Map<number, number>
  resolvedIds: Set<number>
  hasRequested: boolean
}

type AttemptOutcome = 'continue' | 'stopped' | 'paused_rate_limit'

/**
 * Runs one paced request for an Article, sharing pacing and attempt bookkeeping
 * across the initial pass and the retry pass.
 */
async function runArticleAttempt(
  articleId: number,
  state: FanoutRunState,
): Promise<AttemptOutcome> {
  if (stopIfAborted(state.progress, state.options)) {
    return 'stopped'
  }

  if (state.hasRequested && state.pacingMs > 0) {
    await state.sleep(state.pacingMs, state.options.signal)
    if (stopIfAborted(state.progress, state.options)) {
      return 'stopped'
    }
  }

  state.progress.currentArticleId = articleId
  emitProgress(state.progress, state.options.onProgress)

  const attempt = (state.attemptsById.get(articleId) ?? 0) + 1
  state.attemptsById.set(articleId, attempt)

  const outcome = await processFanoutArticle(
    articleId,
    state.progress,
    state.generateArticleSaran,
    state.options,
    attempt >= MAX_SARAN_ATTEMPTS_PER_ARTICLE,
  )
  state.hasRequested = true

  if (outcome === 'paused_rate_limit') {
    return 'paused_rate_limit'
  }
  if (outcome === 'counted') {
    state.resolvedIds.add(articleId)
  }

  return stopIfAborted(state.progress, state.options) ? 'stopped' : 'continue'
}

/**
 * Sequentially processes pending Article IDs one at a time with rate-limit pacing,
 * stopping immediately if Gemini returns 429 / RESOURCE_EXHAUSTED. When the
 * initial queue drains, re-listed pending Articles from the same run are retried
 * once, keeping the displayed total fixed at the initial count.
 */
export async function fanoutGenerateSaran(
  articleIds: number[],
  generateArticleSaran: GenerateSaranInvoker,
  options: FanoutSaranOptions = {},
): Promise<SaranBatchProgress> {
  const total = articleIds.length
  if (total === 0) {
    const empty: SaranBatchProgress = {
      ...IDLE_SARAN_BATCH_PROGRESS,
      status: 'completed',
    }
    emitProgress(empty, options.onProgress)
    return empty
  }

  const state: FanoutRunState = {
    progress: createRunningProgress(articleIds),
    options,
    generateArticleSaran,
    pacingMs: Math.max(0, options.pacingMs ?? DEFAULT_SARAN_PACING_MS),
    sleep: options.sleep ?? defaultSleep,
    attemptsById: new Map(),
    resolvedIds: new Set(),
    hasRequested: false,
  }

  emitProgress(state.progress, options.onProgress)

  for (const articleId of articleIds) {
    const outcome = await runArticleAttempt(articleId, state)
    if (outcome === 'paused_rate_limit' || outcome === 'stopped') {
      return { ...state.progress }
    }
  }

  if (options.listPendingArticleIds) {
    const stoppedBeforeRelist = stopIfAborted(state.progress, options)
    if (stoppedBeforeRelist) {
      return stoppedBeforeRelist
    }

    let pendingIds: number[]
    try {
      pendingIds = await options.listPendingArticleIds()
    } catch {
      pendingIds = []
    }

    const stoppedAfterRelist = stopIfAborted(state.progress, options)
    if (stoppedAfterRelist) {
      return stoppedAfterRelist
    }

    const initialIds = new Set(articleIds)
    for (const articleId of pendingIds) {
      if (!initialIds.has(articleId)) continue
      if (state.resolvedIds.has(articleId)) continue
      const attempts = state.attemptsById.get(articleId) ?? 0
      if (attempts >= MAX_SARAN_ATTEMPTS_PER_ARTICLE) continue

      const outcome = await runArticleAttempt(articleId, state)
      if (outcome === 'paused_rate_limit' || outcome === 'stopped') {
        return { ...state.progress }
      }
    }
  }

  state.progress.status = 'completed'
  state.progress.currentArticleId = null
  emitProgress(state.progress, options.onProgress)
  return { ...state.progress }
}
