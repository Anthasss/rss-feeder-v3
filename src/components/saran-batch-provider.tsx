import * as React from 'react'
import { toast } from 'sonner'
import { SaranBatchProgressBanner } from '@/components/saran-batch-progress-banner'
import type { SaranStatus } from '@/db/schema'
import { cn } from '@/lib/utils'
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

type SaranArticleDoneListener = (
  articleId: number,
  result: GenerateArticleSaranResult,
) => void

interface SaranBatchProviderProps {
  children: React.ReactNode
  pacingMs?: number
  sleep?: (ms: number) => Promise<void>
  listPendingArticleIds?: () => Promise<number[]>
  generateArticleSaran?: GenerateSaranInvoker
}

interface SaranBatchContextValue {
  progress: SaranBatchProgress
  isRunning: boolean
  loadError: string | null
  isMinimized: boolean
  completedArticleStatuses: ReadonlyMap<number, SaranStatus>
  startBatchGeneration: (options?: {
    pacingMs?: number
  }) => Promise<SaranBatchProgress | null>
  stopBatchGeneration: () => void
  clearProgress: () => void
  toggleMinimized: () => void
  subscribeArticleDone: (listener: SaranArticleDoneListener) => () => void
}

const SaranBatchContext = React.createContext<
  SaranBatchContextValue | undefined
>(undefined)

export const SARAN_BATCH_TOAST_ID = 'saran-batch-progress'

const defaultGenerateArticleSaran: GenerateSaranInvoker = (articleId) =>
  generateArticleSaranFn({ data: { articleId } })

/**
 * Root-level provider that keeps batch Saran generation running and visible
 * across route transitions.
 */
export function SaranBatchProvider({
  children,
  pacingMs = DEFAULT_SARAN_PACING_MS,
  sleep,
  listPendingArticleIds = listPendingSaranArticleIdsFn,
  generateArticleSaran = defaultGenerateArticleSaran,
}: SaranBatchProviderProps) {
  const [progress, setProgress] = React.useState<SaranBatchProgress>(
    IDLE_SARAN_BATCH_PROGRESS,
  )
  const [isRunning, setIsRunning] = React.useState(false)
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const [isMinimized, setIsMinimized] = React.useState(false)
  const [completedArticleStatuses, setCompletedArticleStatuses] =
    React.useState<ReadonlyMap<number, SaranStatus>>(() => new Map())

  const isRunningRef = React.useRef(false)
  const abortControllerRef = React.useRef<AbortController | null>(null)
  const listPendingRef = React.useRef(listPendingArticleIds)
  listPendingRef.current = listPendingArticleIds

  const generateRef = React.useRef(generateArticleSaran)
  generateRef.current = generateArticleSaran

  const sleepRef = React.useRef(sleep)
  sleepRef.current = sleep

  const listenersRef = React.useRef<Set<SaranArticleDoneListener>>(new Set())

  const subscribeArticleDone = React.useCallback(
    (listener: SaranArticleDoneListener) => {
      listenersRef.current.add(listener)
      return () => {
        listenersRef.current.delete(listener)
      }
    },
    [],
  )

  const startBatchGeneration = React.useCallback(
    async (overrideOptions?: {
      pacingMs?: number
    }): Promise<SaranBatchProgress | null> => {
      if (isRunningRef.current) return null
      isRunningRef.current = true
      const controller = new AbortController()
      abortControllerRef.current = controller
      setIsRunning(true)
      setLoadError(null)
      setIsMinimized(false)
      setCompletedArticleStatuses(new Map())

      try {
        const pendingIds = await listPendingRef.current()
        return await fanoutGenerateSaran(
          pendingIds,
          (articleId) => generateRef.current(articleId),
          {
            pacingMs: overrideOptions?.pacingMs ?? pacingMs,
            sleep: sleepRef.current,
            signal: controller.signal,
            listPendingArticleIds: () => listPendingRef.current(),
            onProgress: (next) => {
              setProgress(next)
            },
            onArticleDone: (articleId, result) => {
              setCompletedArticleStatuses((prev) => {
                const next = new Map(prev)
                next.set(articleId, result.status)
                return next
              })
              for (const listener of listenersRef.current) {
                listener(articleId, result)
              }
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
        abortControllerRef.current = null
        isRunningRef.current = false
        setIsRunning(false)
      }
    },
    [pacingMs],
  )

  const stopBatchGeneration = React.useCallback(() => {
    abortControllerRef.current?.abort()
  }, [])

  const clearProgress = React.useCallback(() => {
    if (isRunningRef.current) return
    setProgress(IDLE_SARAN_BATCH_PROGRESS)
    setLoadError(null)
    setIsMinimized(false)
    setCompletedArticleStatuses(new Map())
  }, [])

  const toggleMinimized = React.useCallback(() => {
    setIsMinimized((prev) => !prev)
  }, [])

  React.useEffect(() => {
    if (progress.status === 'idle' && !loadError) {
      toast.dismiss(SARAN_BATCH_TOAST_ID)
      return
    }

    toast.custom(
      () => (
        <SaranBatchProgressBanner
          progress={progress}
          isRunning={isRunning}
          loadError={loadError}
          onStop={stopBatchGeneration}
          onDismiss={clearProgress}
          isMinimized={isMinimized}
          onToggleMinimize={toggleMinimized}
          className={cn(
            'pointer-events-auto bg-card shadow-lg',
            isMinimized ? 'w-auto' : 'w-[min(24rem,calc(100vw-2rem))]',
          )}
        />
      ),
      {
        id: SARAN_BATCH_TOAST_ID,
        duration: Infinity,
      },
    )
  }, [
    progress,
    isRunning,
    loadError,
    isMinimized,
    stopBatchGeneration,
    clearProgress,
    toggleMinimized,
  ])

  React.useEffect(() => {
    return () => {
      toast.dismiss(SARAN_BATCH_TOAST_ID)
    }
  }, [])

  const value = React.useMemo<SaranBatchContextValue>(
    () => ({
      progress,
      isRunning,
      loadError,
      isMinimized,
      completedArticleStatuses,
      startBatchGeneration,
      stopBatchGeneration,
      clearProgress,
      toggleMinimized,
      subscribeArticleDone,
    }),
    [
      progress,
      isRunning,
      loadError,
      isMinimized,
      completedArticleStatuses,
      startBatchGeneration,
      stopBatchGeneration,
      clearProgress,
      toggleMinimized,
      subscribeArticleDone,
    ],
  )

  return (
    <SaranBatchContext.Provider value={value}>
      {children}
    </SaranBatchContext.Provider>
  )
}

export function useSaranBatch(): SaranBatchContextValue {
  const ctx = React.useContext(SaranBatchContext)
  if (!ctx) {
    throw new Error('useSaranBatch must be used within a SaranBatchProvider')
  }
  return ctx
}

export function useSaranBatchOptional(): SaranBatchContextValue | null {
  return React.useContext(SaranBatchContext) ?? null
}
