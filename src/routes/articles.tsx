// NOTE: Router
import { createFileRoute } from '@tanstack/react-router'

// NOTE: Components
import { ArticleDetailDrawer } from '@/components/articles/article-detail-drawer'
import { ArticleFilterBar } from '@/components/articles/article-filter-bar'
import { ArticleHeader } from '@/components/articles/article-header'
import { ArticleList } from '@/components/articles/article-list'
import { Card, CardContent, CardHeader } from '@/components/ui/card'

// NOTE: Hooks
import { useArticlesPage } from '@/hooks/use-articles-page'

// NOTE: Libraries, server functions & types
import type { Feed } from '@/db/schema'
import {
  listArticlesFn,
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
  const {
    articlesResult,
    filters,
    isLoading,
    listError,
    selectedArticle,
    setSelectedArticle,
    handleFiltersChange,
    handlePageChange,
    handleCloseDrawer,
    handleSaranStatusUpdated,
  } = useArticlesPage(initialArticles)

  return (
    <div className="space-y-6">
      {/* NOTE: Page header at the top */}
      <ArticleHeader
        feedCount={initialFeeds.length}
        totalCount={articlesResult.totalCount}
        isLoading={isLoading}
        saranPacingMs={saranPacingMs}
      />

      {/* NOTE: Filters + Article list in the main content area */}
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

      {/* NOTE: Article detail drawer sliding in from the right */}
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
