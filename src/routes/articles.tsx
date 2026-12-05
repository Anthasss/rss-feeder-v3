import * as React from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { ArticleDetailDrawer } from '@/components/articles/article-detail-drawer'
import { ArticleFilterBar } from '@/components/articles/article-filter-bar'
import { ArticleHeader } from '@/components/articles/article-header'
import {
  DEFAULT_FILTERS,
  type ArticleFilterState,
} from '@/components/articles/article-helpers'
import { ArticleList } from '@/components/articles/article-list'
import { useSaranBatch } from '@/components/saran-batch-provider'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import type { Feed, SaranStatus } from '@/db/schema'
import { getErrorMessage } from '@/lib/error'
import {
  listArticlesFn,
  type ArticleListItem,
  type ListArticlesResult,
} from '@/server/articles'
import { listFeedsFn } from '@/server/feeds'

export const Route = createFileRoute('/articles')({
  loader: async () => {
    const [articles, feeds] = await Promise.all([
      listArticlesFn({ data: { page: 1 } }),
      listFeedsFn(),
    ])
    return { articles, feeds }
  },
  component: ArticlesRouteComponent,
})

function ArticlesRouteComponent() {
  const { articles, feeds } = Route.useLoaderData()
  return <ArticlesPage initialArticles={articles} initialFeeds={feeds} />
}

const EMPTY_ARTICLES_RESULT: ListArticlesResult = {
  items: [],
  totalCount: 0,
  page: 1,
  pageSize: 25,
  totalPages: 0,
}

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

interface ArticlesPageProps {
  initialArticles?: ListArticlesResult
  initialFeeds?: Feed[]
  saranPacingMs?: number
}

export function ArticlesPage({
  initialArticles = EMPTY_ARTICLES_RESULT,
  initialFeeds = [],
  saranPacingMs,
}: ArticlesPageProps) {
  const [articlesResult, setArticlesResult] =
    React.useState<ListArticlesResult>(initialArticles)
  const [filters, setFilters] =
    React.useState<ArticleFilterState>(DEFAULT_FILTERS)
  const [isLoading, setIsLoading] = React.useState(false)
  const [listError, setListError] = React.useState<string | null>(null)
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
      setListError('From date must be on or before To date.')
      return
    }

    const requestId = ++requestSeqRef.current
    setListError(null)
    setIsLoading(true)

    const trimmedQuery = nextFilters.query.trim()
    const parsedFeedId = nextFilters.feedId
      ? Number.parseInt(nextFilters.feedId, 10)
      : undefined

    try {
      const result = await listArticlesFn({
        data: {
          query: trimmedQuery.length > 0 ? trimmedQuery : undefined,
          feedId:
            parsedFeedId !== undefined && Number.isFinite(parsedFeedId)
              ? parsedFeedId
              : undefined,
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
        setListError(getErrorMessage(error, 'Failed to load Articles.'))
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

  return (
    <div className="space-y-6">
      <ArticleHeader
        feedCount={initialFeeds.length}
        totalCount={articlesResult.totalCount}
        isLoading={isLoading}
        filters={filters}
        saranPacingMs={saranPacingMs}
      />

      <Card>
        <CardHeader className="border-b border-border">
          <ArticleFilterBar
            filters={filters}
            feeds={initialFeeds}
            isLoading={isLoading}
            onFiltersChange={handleFiltersChange}
          />
        </CardHeader>
        <CardContent className="pt-5">
          <ArticleList
            articlesResult={articlesResult}
            isLoading={isLoading}
            listError={listError}
            onSelectArticle={setSelectedArticle}
            onPageChange={handlePageChange}
          />
        </CardContent>
      </Card>

      {selectedArticle && (
        <ArticleDetailDrawer
          article={selectedArticle}
          onClose={handleCloseDrawer}
          onSaranStatusUpdated={handleSaranStatusUpdated}
        />
      )}
    </div>
  )
}
