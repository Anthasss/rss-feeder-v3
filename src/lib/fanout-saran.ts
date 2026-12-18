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

/** Per-Article bookkeeping for one run: attempts made and whether it is closed out. */
interface ArticleRunRecord {
  attempts: number
  /** True once the Article has exactly one counted outcome for this run. */
  settled: boolean
}

interface FanoutRunState {
  progress: SaranBatchProgress
  options: FanoutSaranOptions
  generateArticleSaran: GenerateSaranInvoker
  pacingMs: number
  sleep: (ms: number, signal?: AbortSignal) => Promise<void>
  articles: Map<number, ArticleRunRecord>
  hasRequested: boolean
}

/** What one paced attempt means for the pass that is running it. */
type AttemptOutcome = 'continue' | 'stopped' | 'paused_rate_limit'

function recordFor(
  state: FanoutRunState,
  articleId: number,
): ArticleRunRecord {
  let record = state.articles.get(articleId)
  if (!record) {
    record = { attempts: 0, settled: false }
    state.articles.set(articleId, record)
  }
  return record
}

function hasAttemptLeft(state: FanoutRunState, articleId: number): boolean {
  return (
    recordFor(state, articleId).attempts < MAX_SARAN_ATTEMPTS_PER_ARTICLE
  )
}

/**
 * Closes one segment for an Article that has no counted outcome yet. The error
 * segment is display-only: no database status is written, so a still-pending
 * Article stays pending for the next run.
 */
function settleArticle(state: FanoutRunState, articleId: number): boolean {
  const record = recordFor(state, articleId)
  if (record.settled) {
    return false
  }
  record.settled = true
  state.progress.errorCount += 1
  state.progress.processed += 1
  state.progress.remainingCount =
    state.progress.total - state.progress.processed
  return true
}

async function processFanoutArticle(
  articleId: number,
  state: FanoutRunState,
  isLastAttempt: boolean,
): Promise<AttemptOutcome> {
  const { progress, options } = state
  try {
    const result = await state.generateArticleSaran(articleId)
    if (result.status === 'no_problem') {
      progress.noProblemCount += 1
    } else {
      progress.completedCount += 1
    }
    progress.processed += 1
    progress.remainingCount = progress.total - progress.processed
    recordFor(state, articleId).settled = true
    options.onArticleDone?.(articleId, result)
    emitProgress(progress, options.onProgress)
    return 'continue'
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
      return 'continue'
    }

    // Non-503 errors, and a 503 on the final attempt, close this run's segment
    // for the Article. The 503 case is display-only: no status is written, so
    // the Article stays pending for the next run.
    settleArticle(state, articleId)
    emitProgress(progress, options.onProgress)
    return 'continue'
  }
}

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

  recordFor(state, articleId).attempts += 1
  const isLastAttempt = !hasAttemptLeft(state, articleId)

  const outcome = await processFanoutArticle(articleId, state, isLastAttempt)
  state.hasRequested = true

  if (outcome === 'paused_rate_limit') {
    return 'paused_rate_limit'
  }

  return stopIfAborted(state.progress, state.options) ? 'stopped' : 'continue'
}

/**
 * Drains an ordered list of IDs with the shared attempt runner. Returns the
 * progress snapshot when the pass is stopped or paused, or null when it drains.
 */
async function runAttempts(
  articleIds: Iterable<number>,
  state: FanoutRunState,
  shouldAttempt: (articleId: number) => boolean = () => true,
): Promise<SaranBatchProgress | null> {
  for (const articleId of articleIds) {
    if (!shouldAttempt(articleId)) {
      continue
    }
    const outcome = await runArticleAttempt(articleId, state)
    if (outcome === 'paused_rate_limit' || outcome === 'stopped') {
      return { ...state.progress }
    }
  }
  return null
}

/**
 * Closes out any original Article that never received a counted outcome, so a
 * completed run always has segment counts that sum to the fixed total. This is
 * display-only; the database status is untouched.
 */
function settleRunRemainder(
  state: FanoutRunState,
  articleIds: number[],
): void {
  let changed = false
  for (const articleId of articleIds) {
    if (settleArticle(state, articleId)) {
      changed = true
    }
  }
  if (changed) {
    emitProgress(state.progress, state.options.onProgress)
  }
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
    articles: new Map(),
    hasRequested: false,
  }

  emitProgress(state.progress, options.onProgress)

  const haltedInInitialPass = await runAttempts(articleIds, state)
  if (haltedInInitialPass) {
    return haltedInInitialPass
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
    const haltedInRetryPass = await runAttempts(
      pendingIds,
      state,
      (articleId) =>
        initialIds.has(articleId) &&
        !recordFor(state, articleId).settled &&
        hasAttemptLeft(state, articleId),
    )
    if (haltedInRetryPass) {
      return haltedInRetryPass
    }

    settleRunRemainder(state, articleIds)
  }

  state.progress.status = 'completed'
  state.progress.currentArticleId = null
  emitProgress(state.progress, options.onProgress)
  return { ...state.progress }
}
