import * as React from 'react'
import { toast } from 'sonner'
import { BulkFetchProgressToast } from '@/components/bulk-fetch-progress-toast'
import { useFanoutFetch } from '@/hooks/use-fanout-fetch'
import {
  selectBulkProgressItems,
  type CollectFeedInvoker,
  type FanoutFeedTarget,
  type FanoutFetchSummary,
  type FeedFetchProgress,
} from '@/lib/fanout-fetch'

export const BULK_FETCH_TOAST_ID = 'bulk-fetch-progress'

type FeedSucceededListener = (
  feedId: number,
  progress: FeedFetchProgress,
) => void

interface FanoutFetchProviderProps {
  children: React.ReactNode
  concurrency?: number
  collectFeed?: CollectFeedInvoker
}

interface FanoutFetchContextValue {
  progressByFeedId: Record<number, FeedFetchProgress>
  bulkFeedIds: number[]
  bulkProgressItems: FeedFetchProgress[]
  isBulkFetching: boolean
  fetchSingleFeed: (
    feed: Pick<FanoutFeedTarget, 'id' | 'title'>,
  ) => Promise<FeedFetchProgress>
  fetchAllActiveFeeds: (
    feeds: FanoutFeedTarget[],
  ) => Promise<FanoutFetchSummary | null>
  clearBulkProgress: () => void
  subscribeFeedSucceeded: (listener: FeedSucceededListener) => () => void
}

const FanoutFetchContext = React.createContext<
  FanoutFetchContextValue | undefined
>(undefined)

/**
 * Root-level provider that keeps manual single-Feed and bulk active-Feed
 * fetching state alive across route transitions and renders the live progress
 * toast via Sonner.
 */
export function FanoutFetchProvider({
  children,
  concurrency,
  collectFeed,
}: FanoutFetchProviderProps) {
  const listenersRef = React.useRef<Set<FeedSucceededListener>>(new Set())

  const subscribeFeedSucceeded = React.useCallback(
    (listener: FeedSucceededListener) => {
      listenersRef.current.add(listener)
      return () => {
        listenersRef.current.delete(listener)
      }
    },
    [],
  )

  const handleFeedSucceeded = React.useCallback(
    (feedId: number, progress: FeedFetchProgress) => {
      for (const listener of listenersRef.current) {
        listener(feedId, progress)
      }
    },
    [],
  )

  const {
    progressByFeedId,
    bulkFeedIds,
    isBulkFetching,
    fetchSingleFeed,
    fetchAllActiveFeeds,
    clearBulkProgress,
  } = useFanoutFetch({
    concurrency,
    collectFeed,
    onFeedSucceeded: handleFeedSucceeded,
  })

  const bulkProgressItems = React.useMemo(
    () => selectBulkProgressItems(bulkFeedIds, progressByFeedId),
    [bulkFeedIds, progressByFeedId],
  )

  React.useEffect(() => {
    if (bulkProgressItems.length === 0) {
      toast.dismiss(BULK_FETCH_TOAST_ID)
      return
    }

    toast.custom(
      () => (
        <BulkFetchProgressToast
          items={bulkProgressItems}
          isFetching={isBulkFetching}
          onDismiss={clearBulkProgress}
        />
      ),
      {
        id: BULK_FETCH_TOAST_ID,
        duration: Infinity,
      },
    )
  }, [bulkProgressItems, isBulkFetching, clearBulkProgress])

  React.useEffect(() => {
    return () => {
      toast.dismiss(BULK_FETCH_TOAST_ID)
    }
  }, [])

  const value = React.useMemo<FanoutFetchContextValue>(
    () => ({
      progressByFeedId,
      bulkFeedIds,
      bulkProgressItems,
      isBulkFetching,
      fetchSingleFeed,
      fetchAllActiveFeeds,
      clearBulkProgress,
      subscribeFeedSucceeded,
    }),
    [
      progressByFeedId,
      bulkFeedIds,
      bulkProgressItems,
      isBulkFetching,
      fetchSingleFeed,
      fetchAllActiveFeeds,
      clearBulkProgress,
      subscribeFeedSucceeded,
    ],
  )

  return (
    <FanoutFetchContext.Provider value={value}>
      {children}
    </FanoutFetchContext.Provider>
  )
}

export function useFanoutFetchContext(): FanoutFetchContextValue {
  const ctx = React.useContext(FanoutFetchContext)
  if (!ctx) {
    throw new Error(
      'useFanoutFetchContext must be used within a FanoutFetchProvider',
    )
  }
  return ctx
}

export function useFanoutFetchOptional(): FanoutFetchContextValue | null {
  return React.useContext(FanoutFetchContext) ?? null
}
