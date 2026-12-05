import type { GenerateArticleSaranResult } from '@/server/saran-core'
import { isRateLimitError, isServiceUnavailableError } from './rate-limit'

/**
 * ~4.3s pacing keeps sequential requests safely under the Gemini Free Tier 15 RPM limit (~14 RPM).
 */
export const DEFAULT_SARAN_PACING_MS = 4300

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

async function processFanoutArticle(
  articleId: number,
  progress: SaranBatchProgress,
  generateArticleSaran: GenerateSaranInvoker,
  options: FanoutSaranOptions,
): Promise<'continue' | 'paused_rate_limit'> {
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
    return 'continue'
  } catch (error) {
    if (isRateLimitError(error)) {
      progress.status = 'paused_rate_limit'
      progress.currentArticleId = null
      progress.rateLimitMessage = RATE_LIMIT_PAUSED_MESSAGE
      emitProgress(progress, options.onProgress)
      return 'paused_rate_limit'
    }

    if (!isServiceUnavailableError(error)) {
      progress.errorCount += 1
      progress.processed += 1
      progress.remainingCount = progress.total - progress.processed
    }
    emitProgress(progress, options.onProgress)
    return 'continue'
  }
}

async function waitForPacingAndCheckAbort(
  idx: number,
  total: number,
  pacingMs: number,
  sleep: (ms: number, signal?: AbortSignal) => Promise<void>,
  progress: SaranBatchProgress,
  options: FanoutSaranOptions,
): Promise<SaranBatchProgress | null> {
  if (idx >= total - 1 || pacingMs <= 0) {
    return null
  }
  await sleep(pacingMs, options.signal)
  return stopIfAborted(progress, options)
}

/**
 * Sequentially processes pending Article IDs one at a time with rate-limit pacing,
 * stopping immediately if Gemini returns 429 / RESOURCE_EXHAUSTED.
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

  const pacingMs = Math.max(0, options.pacingMs ?? DEFAULT_SARAN_PACING_MS)
  const sleep = options.sleep ?? defaultSleep
  const progress = createRunningProgress(articleIds)

  emitProgress(progress, options.onProgress)

  for (let idx = 0; idx < total; idx += 1) {
    const stoppedBeforeArticle = stopIfAborted(progress, options)
    if (stoppedBeforeArticle) {
      return stoppedBeforeArticle
    }

    const articleId = articleIds[idx]
    progress.currentArticleId = articleId
    emitProgress(progress, options.onProgress)

    const outcome = await processFanoutArticle(
      articleId,
      progress,
      generateArticleSaran,
      options,
    )
    if (outcome === 'paused_rate_limit') {
      return { ...progress }
    }

    const stoppedAfterArticle = stopIfAborted(progress, options)
    if (stoppedAfterArticle) {
      return stoppedAfterArticle
    }

    const stoppedAfterSleep = await waitForPacingAndCheckAbort(
      idx,
      total,
      pacingMs,
      sleep,
      progress,
      options,
    )
    if (stoppedAfterSleep) {
      return stoppedAfterSleep
    }
  }

  progress.status = 'completed'
  progress.currentArticleId = null
  emitProgress(progress, options.onProgress)
  return { ...progress }
}
