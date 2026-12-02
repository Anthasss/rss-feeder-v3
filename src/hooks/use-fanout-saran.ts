import * as React from 'react'
import {
  DEFAULT_SARAN_PACING_MS,
  IDLE_SARAN_BATCH_PROGRESS,
  fanoutGenerateSaran,
  type GenerateSaranInvoker,
  type SaranBatchProgress,
} from '@/lib/fanout-saran'
import {
  generateArticleSaranFn,
  listPendingSaranArticleIdsFn,
  type GenerateArticleSaranResult,
} from '@/server/saran'

export interface UseFanoutSaranOptions {
  pacingMs?: number
  sleep?: (ms: number) => Promise<void>
  listPendingArticleIds?: () => Promise<number[]>
  generateArticleSaran?: GenerateSaranInvoker
  onArticleDone?: (
    articleId: number,
    result: GenerateArticleSaranResult,
  ) => void
}

export interface UseFanoutSaranReturn {
  progress: SaranBatchProgress
  isRunning: boolean
  loadError: string | null
  startBatchGeneration: () => Promise<SaranBatchProgress | null>
  clearProgress: () => void
}

const defaultGenerateArticleSaran: GenerateSaranInvoker = (articleId) =>
  generateArticleSaranFn({ data: { articleId } })

/**
 * React hook for manual batch Saran generation across pending Articles with
 * ~4.3s rate-limit pacing and immediate clean stop on 429 / RESOURCE_EXHAUSTED.
 */
export function useFanoutSaran(
  options: UseFanoutSaranOptions = {},
): UseFanoutSaranReturn {
  const {
    pacingMs = DEFAULT_SARAN_PACING_MS,
    sleep,
    listPendingArticleIds = listPendingSaranArticleIdsFn,
    generateArticleSaran = defaultGenerateArticleSaran,
    onArticleDone,
  } = options

  const [progress, setProgress] = React.useState<SaranBatchProgress>(
    IDLE_SARAN_BATCH_PROGRESS,
  )
  const [isRunning, setIsRunning] = React.useState(false)
  const [loadError, setLoadError] = React.useState<string | null>(null)

  const listPendingRef = React.useRef(listPendingArticleIds)
  listPendingRef.current = listPendingArticleIds

  const generateRef = React.useRef(generateArticleSaran)
  generateRef.current = generateArticleSaran

  const onArticleDoneRef = React.useRef(onArticleDone)
  onArticleDoneRef.current = onArticleDone

  const sleepRef = React.useRef(sleep)
  sleepRef.current = sleep

  const startBatchGeneration =
    React.useCallback(async (): Promise<SaranBatchProgress | null> => {
      if (isRunning) return null
      setIsRunning(true)
      setLoadError(null)

      try {
        const pendingIds = await listPendingRef.current()
        return await fanoutGenerateSaran(
          pendingIds,
          (articleId) => generateRef.current(articleId),
          {
            pacingMs,
            sleep: sleepRef.current,
            onProgress: (next) => {
              setProgress(next)
            },
            onArticleDone: (articleId, result) => {
              onArticleDoneRef.current?.(articleId, result)
            },
          },
        )
      } catch (error) {
        const message =
          error instanceof Error && error.message.trim()
            ? error.message
            : 'Failed to load pending Articles for Saran generation.'
        setLoadError(message)
        return null
      } finally {
        setIsRunning(false)
      }
    }, [isRunning, pacingMs])

  const clearProgress = React.useCallback(() => {
    if (isRunning) return
    setProgress(IDLE_SARAN_BATCH_PROGRESS)
    setLoadError(null)
  }, [isRunning])

  return {
    progress,
    isRunning,
    loadError,
    startBatchGeneration,
    clearProgress,
  }
}
