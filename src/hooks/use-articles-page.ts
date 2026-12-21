import * as React from 'react'
import {
  DEFAULT_FILTERS,
  type ArticleFilterState,
} from '@/components/articles/article-helpers'
import { showErrorToast } from '@/components/error-toast'
import { useSaranBatch } from '@/components/saran-batch-provider'
import type { SaranStatus } from '@/db/schema'
import { getErrorMessage } from '@/lib/error'
import { parsePositiveInt } from '@/lib/parse-positive-int'
import {
  listArticlesFn,
  type ArticleListItem,
  type ListArticlesResult,
} from '@/server/articles'

function applySaranStatuses(
  prev: ListArticlesResult,
  statusByArticleId: ReadonlyMap<number, SaranStatus>,
): ListArticlesResult {
  let changed = false
  const nextItems = prev.items.map((article) => {
    const nextStatus = statusByArticleId.get(article.id)
    if (nextStatus && nextStatus !== article.saranStatus) {
      changed = true
      return { ...article, saranStatus: nextStatus }
    }
    return article
  })
  return changed ? { ...prev, items: nextItems } : prev
}

/**
 * Manages the Articles list query state, filters, pagination, drawer
 * selection, and live Saran status updates.
 */
export function useArticlesPage(initialArticles: ListArticlesResult) {
  const [articlesResult, setArticlesResult] =
    React.useState<ListArticlesResult>(initialArticles)
  const [filters, setFilters] =
    React.useState<ArticleFilterState>(DEFAULT_FILTERS)
  const [isLoading, setIsLoading] = React.useState(false)
  const [selectedArticle, setSelectedArticle] =
    React.useState<ArticleListItem | null>(null)
  const requestSeqRef = React.useRef(0)

  const { completedArticleStatuses, subscribeArticleDone } = useSaranBatch()

  React.useEffect(() => {
    setArticlesResult(initialArticles)
  }, [initialArticles])

  React.useEffect(() => {
    if (completedArticleStatuses.size === 0) return
    setArticlesResult((prev) =>
      applySaranStatuses(prev, completedArticleStatuses),
    )
  }, [completedArticleStatuses])

  React.useEffect(() => {
    return subscribeArticleDone((articleId, result) => {
      setArticlesResult((prev) =>
        applySaranStatuses(prev, new Map([[articleId, result.status]])),
      )
    })
  }, [subscribeArticleDone])

  async function runQuery(nextFilters: ArticleFilterState, page: number) {
    if (
      nextFilters.from &&
      nextFilters.to &&
      nextFilters.from > nextFilters.to
    ) {
      showErrorToast('From date must be on or before To date.', {
        id: 'articles-list-error',
      })
      return
    }

    const requestId = ++requestSeqRef.current
    setIsLoading(true)

    const trimmedQuery = nextFilters.query.trim()
    const parsedFeedId = parsePositiveInt(nextFilters.feedId)

    try {
      const result = await listArticlesFn({
        data: {
          query: trimmedQuery.length > 0 ? trimmedQuery : undefined,
          feedId: parsedFeedId,
          ...(nextFilters.saranStatus !== 'all'
            ? { saranStatus: nextFilters.saranStatus }
            : {}),
          from: nextFilters.from || undefined,
          to: nextFilters.to || undefined,
          sortBy: nextFilters.sortBy,
          sortOrder: nextFilters.sortOrder,
          page,
        },
      })

      if (requestId === requestSeqRef.current) {
        setArticlesResult(result)
      }
    } catch (error) {
      if (requestId === requestSeqRef.current) {
        showErrorToast(getErrorMessage(error, 'Failed to load Articles.'), {
          id: 'articles-list-error',
        })
      }
    } finally {
      if (requestId === requestSeqRef.current) {
        setIsLoading(false)
      }
    }
  }

  function handleFiltersChange(nextFilters: ArticleFilterState) {
    setFilters(nextFilters)
    void runQuery(nextFilters, 1)
  }

  function handlePageChange(nextPage: number) {
    if (
      nextPage < 1 ||
      (articlesResult.totalPages > 0 && nextPage > articlesResult.totalPages) ||
      nextPage === articlesResult.page
    ) {
      return
    }
    void runQuery(filters, nextPage)
  }

  const handleCloseDrawer = React.useCallback(() => {
    setSelectedArticle(null)
  }, [])

  const handleSaranStatusUpdated = React.useCallback(
    (articleId: number, status: SaranStatus) => {
      setArticlesResult((prev) =>
        applySaranStatuses(prev, new Map([[articleId, status]])),
      )
    },
    [],
  )

  return {
    articlesResult,
    filters,
    isLoading,
    selectedArticle,
    setSelectedArticle,
    handleFiltersChange,
    handlePageChange,
    handleCloseDrawer,
    handleSaranStatusUpdated,
  }
}
