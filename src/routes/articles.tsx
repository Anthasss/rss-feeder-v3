import * as React from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight, ExternalLink, Search, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import type { Feed } from '@/db/schema'
import {
  getArticleFn,
  listArticlesFn,
  type ArticleDetail,
  type ArticleListItem,
  type ArticleSortField,
  type ListArticlesResult,
  type SortDirection,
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

const INPUT_CLASS =
  'flex h-9 w-full rounded-none border border-input bg-background px-3 py-1 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50'

interface ArticleFilterState {
  query: string
  feedId: string
  from: string
  to: string
  sortBy: ArticleSortField
  sortOrder: SortDirection
}

const DEFAULT_FILTERS: ArticleFilterState = {
  query: '',
  feedId: '',
  from: '',
  to: '',
  sortBy: 'publishedAt',
  sortOrder: 'desc',
}

function formatUtcTimestamp(value: Date | string | null): string {
  if (!value) return 'Unknown date'
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return 'Unknown date'
  return `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`
}

function buildExcerpt(contentText: string | null, maxLength = 220): string {
  if (!contentText) return ''
  const normalized = contentText.replace(/\s+/g, ' ').trim()
  if (normalized.length <= maxLength) return normalized
  return `${normalized.slice(0, maxLength).trimEnd()}...`
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message
  }
  return fallback
}

function toSafeHttpUrl(rawUrl: string | null): string | null {
  if (!rawUrl) return null
  try {
    const parsed = new URL(rawUrl)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString()
    }
    return null
  } catch {
    return null
  }
}

export interface ArticlesPageProps {
  initialArticles?: ListArticlesResult
  initialFeeds?: Feed[]
}

export function ArticlesPage({
  initialArticles = EMPTY_ARTICLES_RESULT,
  initialFeeds = [],
}: ArticlesPageProps) {
  const [articlesResult, setArticlesResult] =
    React.useState<ListArticlesResult>(initialArticles)
  const [searchInput, setSearchInput] = React.useState('')
  const [filters, setFilters] =
    React.useState<ArticleFilterState>(DEFAULT_FILTERS)
  const [isLoading, setIsLoading] = React.useState(false)
  const [listError, setListError] = React.useState<string | null>(null)
  const requestSeqRef = React.useRef(0)

  const [selectedArticle, setSelectedArticle] =
    React.useState<ArticleListItem | null>(null)
  const [articleDetail, setArticleDetail] =
    React.useState<ArticleDetail | null>(null)
  const [isDetailLoading, setIsDetailLoading] = React.useState(false)
  const [detailError, setDetailError] = React.useState<string | null>(null)
  const detailSeqRef = React.useRef(0)

  const feeds = initialFeeds

  const closeArticleDrawer = React.useCallback(() => {
    detailSeqRef.current += 1
    setSelectedArticle(null)
    setArticleDetail(null)
    setDetailError(null)
    setIsDetailLoading(false)
  }, [])

  React.useEffect(() => {
    if (!selectedArticle) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        closeArticleDrawer()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selectedArticle, closeArticleDrawer])

  const hasActiveFilters =
    searchInput.trim().length > 0 ||
    filters.query.trim().length > 0 ||
    filters.feedId !== '' ||
    filters.from !== '' ||
    filters.to !== '' ||
    filters.sortBy !== DEFAULT_FILTERS.sortBy ||
    filters.sortOrder !== DEFAULT_FILTERS.sortOrder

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
          from: nextFilters.from
            ? `${nextFilters.from}T00:00:00.000Z`
            : undefined,
          to: nextFilters.to ? `${nextFilters.to}T23:59:59.999Z` : undefined,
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

  function updateAndFetch(patch: Partial<ArticleFilterState>) {
    const nextFilters = { ...filters, ...patch }
    setFilters(nextFilters)
    void runQuery(nextFilters, 1)
  }

  function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextFilters = { ...filters, query: searchInput }
    setFilters(nextFilters)
    void runQuery(nextFilters, 1)
  }

  function handleClearFilters() {
    setSearchInput('')
    setFilters(DEFAULT_FILTERS)
    void runQuery(DEFAULT_FILTERS, 1)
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

  async function openArticleDrawer(article: ArticleListItem) {
    const requestId = ++detailSeqRef.current
    setSelectedArticle(article)
    setArticleDetail(null)
    setDetailError(null)
    setIsDetailLoading(true)

    try {
      const detail = await getArticleFn({ data: { id: article.id } })
      if (requestId === detailSeqRef.current) {
        setArticleDetail(detail)
      }
    } catch (error) {
      if (requestId === detailSeqRef.current) {
        setDetailError(
          getErrorMessage(error, 'Failed to load Article content.'),
        )
      }
    } finally {
      if (requestId === detailSeqRef.current) {
        setIsDetailLoading(false)
      }
    }
  }

  const activeDrawerMeta = articleDetail ?? selectedArticle
  const safeDrawerUrl = activeDrawerMeta
    ? toSafeHttpUrl(activeDrawerMeta.url)
    : null

  const rangeStart =
    articlesResult.totalCount === 0
      ? 0
      : (articlesResult.page - 1) * articlesResult.pageSize + 1
  const rangeEnd = Math.min(
    articlesResult.page * articlesResult.pageSize,
    articlesResult.totalCount,
  )

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-4">
        <h1 className="text-2xl font-semibold tracking-tight">Articles</h1>
        <p className="text-sm text-muted-foreground">
          Search, filter, and inspect collected Articles from {feeds.length}{' '}
          {feeds.length === 1 ? 'Feed' : 'Feeds'}.
        </p>
      </div>

      <Card>
        <CardContent className="pt-5">
          <form onSubmit={handleSearchSubmit} className="space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="flex-1 space-y-1.5">
                <label
                  htmlFor="article-search"
                  className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
                >
                  Search Articles
                </label>
                <div className="relative">
                  <input
                    id="article-search"
                    type="search"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Search title, content, or author..."
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
              <div className="flex items-end gap-2">
                <Button type="submit" disabled={isLoading}>
                  <Search />
                  Search
                </Button>
                {hasActiveFilters && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleClearFilters}
                    disabled={isLoading}
                  >
                    <X />
                    Clear filters
                  </Button>
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div className="space-y-1.5">
                <label
                  htmlFor="article-feed"
                  className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
                >
                  Feed
                </label>
                <select
                  id="article-feed"
                  value={filters.feedId}
                  onChange={(e) => updateAndFetch({ feedId: e.target.value })}
                  className={INPUT_CLASS}
                >
                  <option value="">All Feeds</option>
                  {feeds.map((feed) => (
                    <option key={feed.id} value={String(feed.id)}>
                      {feed.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="article-from"
                  className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
                >
                  From Date
                </label>
                <input
                  id="article-from"
                  type="date"
                  value={filters.from}
                  onChange={(e) => updateAndFetch({ from: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="article-to"
                  className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
                >
                  To Date
                </label>
                <input
                  id="article-to"
                  type="date"
                  value={filters.to}
                  onChange={(e) => updateAndFetch({ to: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="article-sort-by"
                  className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
                >
                  Sort By
                </label>
                <select
                  id="article-sort-by"
                  value={filters.sortBy}
                  onChange={(e) =>
                    updateAndFetch({
                      sortBy: e.target.value as ArticleSortField,
                    })
                  }
                  className={INPUT_CLASS}
                >
                  <option value="publishedAt">Published date</option>
                  <option value="collectedAt">Collected date</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="article-sort-order"
                  className="text-xs font-medium uppercase tracking-wider text-muted-foreground"
                >
                  Sort Order
                </label>
                <select
                  id="article-sort-order"
                  value={filters.sortOrder}
                  onChange={(e) =>
                    updateAndFetch({
                      sortOrder: e.target.value as SortDirection,
                    })
                  }
                  className={INPUT_CLASS}
                >
                  <option value="desc">Newest first</option>
                  <option value="asc">Oldest first</option>
                </select>
              </div>
            </div>

            {listError && (
              <p
                role="alert"
                className="border border-destructive/50 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                {listError}
              </p>
            )}
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div className="space-y-1.5">
            <CardTitle>Collected Articles</CardTitle>
            <CardDescription>
              {articlesResult.totalCount}{' '}
              {articlesResult.totalCount === 1 ? 'Article' : 'Articles'} matched
            </CardDescription>
          </div>
          {isLoading && (
            <span className="font-mono text-xs text-primary">Loading...</span>
          )}
        </CardHeader>
        <CardContent>
          {articlesResult.items.length === 0 ? (
            <div className="border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              No Articles found. Try adjusting your filters or run a Fetch Run
              to collect Articles.
            </div>
          ) : (
            <ul className="divide-y divide-border border border-border">
              {articlesResult.items.map((article: ArticleListItem) => {
                const excerpt = buildExcerpt(article.contentText)
                return (
                  <li key={article.id}>
                    <button
                      type="button"
                      onClick={() => void openArticleDrawer(article)}
                      className="w-full cursor-pointer p-4 text-left transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="secondary">{article.feedTitle}</Badge>
                          {article.author && (
                            <span className="text-xs font-medium text-muted-foreground">
                              {article.author}
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-xs text-muted-foreground">
                          {formatUtcTimestamp(
                            article.publishedAt ?? article.collectedAt,
                          )}
                        </span>
                      </div>
                      <h2 className="mt-2 text-base font-semibold tracking-tight text-foreground">
                        {article.title}
                      </h2>
                      {excerpt && (
                        <p className="mt-1.5 text-sm text-muted-foreground">
                          {excerpt}
                        </p>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}

          {articlesResult.totalPages > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <p className="font-mono text-xs text-muted-foreground">
                Showing {rangeStart}–{rangeEnd} of {articlesResult.totalCount} ·
                Page {articlesResult.page} of {articlesResult.totalPages}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(articlesResult.page - 1)}
                  disabled={isLoading || articlesResult.page <= 1}
                >
                  <ChevronLeft />
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(articlesResult.page + 1)}
                  disabled={
                    isLoading ||
                    articlesResult.page >= articlesResult.totalPages
                  }
                >
                  Next
                  <ChevronRight />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {activeDrawerMeta && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/70"
          onClick={closeArticleDrawer}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="article-drawer-title"
            onClick={(event) => event.stopPropagation()}
            className="flex h-full w-full max-w-2xl flex-col rounded-none border-l border-border bg-card text-card-foreground shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-border p-5">
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>{activeDrawerMeta.feedTitle}</Badge>
                  {activeDrawerMeta.author && (
                    <span className="text-xs font-medium text-muted-foreground">
                      {activeDrawerMeta.author}
                    </span>
                  )}
                </div>
                <h2
                  id="article-drawer-title"
                  className="text-lg font-semibold leading-snug tracking-tight text-foreground"
                >
                  {activeDrawerMeta.title}
                </h2>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-muted-foreground">
                  {activeDrawerMeta.publishedAt && (
                    <span>
                      Published:{' '}
                      {formatUtcTimestamp(activeDrawerMeta.publishedAt)}
                    </span>
                  )}
                  <span>
                    Collected:{' '}
                    {formatUtcTimestamp(activeDrawerMeta.collectedAt)}
                  </span>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={closeArticleDrawer}
              >
                <X />
                Close
              </Button>
            </div>

            {safeDrawerUrl && (
              <div className="border-b border-border bg-muted/40 px-5 py-2.5">
                <a
                  href={safeDrawerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open original Article
                </a>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-5">
              {isDetailLoading && (
                <p className="font-mono text-xs text-muted-foreground">
                  Loading Article content...
                </p>
              )}

              {detailError && (
                <p
                  role="alert"
                  className="border border-destructive/50 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                >
                  {detailError}
                </p>
              )}

              {!isDetailLoading && !detailError && articleDetail && (
                <div className="space-y-4">
                  {articleDetail.contentHtml ? (
                    <div
                      className="space-y-3 text-sm leading-relaxed text-foreground [&_a]:text-primary [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-primary [&_blockquote]:pl-3 [&_blockquote]:text-muted-foreground [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs [&_h1]:text-lg [&_h1]:font-semibold [&_h2]:text-base [&_h2]:font-semibold [&_h3]:text-sm [&_h3]:font-semibold [&_img]:max-w-full [&_li]:ml-5 [&_li]:list-disc [&_p]:mb-3 [&_pre]:overflow-x-auto [&_pre]:border [&_pre]:border-border [&_pre]:bg-muted [&_pre]:p-3"
                      dangerouslySetInnerHTML={{
                        __html: articleDetail.contentHtml,
                      }}
                    />
                  ) : articleDetail.contentText ? (
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                      {articleDetail.contentText}
                    </p>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No content body available for this Article.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
