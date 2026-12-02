import * as React from 'react'
import { createFileRoute } from '@tanstack/react-router'
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  RotateCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardHeader,
} from '@/components/ui/card'
import type { Feed, SaranStatus } from '@/db/schema'
import { useFanoutSaran } from '@/hooks/use-fanout-saran'
import { formatGmt8Timestamp } from '@/lib/date-time'
import {
  getArticleFn,
  listArticlesFn,
  type ArticleDetail,
  type ArticleListItem,
  type ArticleSortField,
  type ListArticlesResult,
  type SaranStatusFilter,
  type SortDirection,
} from '@/server/articles'
import { listFeedsFn } from '@/server/feeds'
import { generateArticleSaranFn } from '@/server/saran'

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
  'h-8 rounded-none border border-input bg-background px-2.5 py-1 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50'

interface ArticleFilterState {
  query: string
  feedId: string
  saranStatus: SaranStatusFilter
  from: string
  to: string
  sortBy: ArticleSortField
  sortOrder: SortDirection
}

const DEFAULT_FILTERS: ArticleFilterState = {
  query: '',
  feedId: '',
  saranStatus: 'all',
  from: '',
  to: '',
  sortBy: 'publishedAt',
  sortOrder: 'desc',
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

function buildSaranExportUrl(
  format: 'csv' | 'jsonl',
  filters: ArticleFilterState,
): string {
  const params = new URLSearchParams({ format })
  const trimmedQuery = filters.query.trim()
  if (trimmedQuery) params.set('query', trimmedQuery)
  if (filters.feedId) params.set('feedId', filters.feedId)
  if (filters.from) params.set('from', filters.from)
  if (filters.to) params.set('to', filters.to)
  if (filters.sortBy) params.set('sortBy', filters.sortBy)
  return `/api/saran/export?${params.toString()}`
}

function getSaranBadgeVariant(
  status: SaranStatus,
): 'default' | 'secondary' | 'destructive' | 'outline' {
  switch (status) {
    case 'completed':
      return 'default'
    case 'error':
      return 'destructive'
    case 'no_problem':
      return 'outline'
    case 'pending':
    default:
      return 'secondary'
  }
}

export interface ArticlesPageProps {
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
  const [isGeneratingSaran, setIsGeneratingSaran] = React.useState(false)
  const [saranActionError, setSaranActionError] = React.useState<string | null>(
    null,
  )
  const detailSeqRef = React.useRef(0)

  const feeds = initialFeeds

  const {
    progress: saranBatch,
    isRunning: isBatchGeneratingSaran,
    loadError: saranBatchLoadError,
    startBatchGeneration,
    clearProgress: clearSaranBatchProgress,
  } = useFanoutSaran({
    pacingMs: saranPacingMs,
    onArticleDone: (articleId, result) => {
      setArticlesResult((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === articleId ? { ...item, saranStatus: result.status } : item,
        ),
      }))
    },
  })

  const closeArticleDrawer = React.useCallback(() => {
    detailSeqRef.current += 1
    setSelectedArticle(null)
    setArticleDetail(null)
    setDetailError(null)
    setIsDetailLoading(false)
    setIsGeneratingSaran(false)
    setSaranActionError(null)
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
    filters.saranStatus !== DEFAULT_FILTERS.saranStatus ||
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
    setSaranActionError(null)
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

  async function handleGenerateSaran(articleId: number, retry = false) {
    const requestId = detailSeqRef.current
    setIsGeneratingSaran(true)
    setSaranActionError(null)

    try {
      const result = await generateArticleSaranFn({
        data: retry ? { articleId, retry: true } : { articleId },
      })
      if (requestId !== detailSeqRef.current) return

      setArticleDetail((prev) =>
        prev && prev.id === articleId
          ? {
              ...prev,
              saranStatus: result.status,
              saranError: result.error,
              saranProcessedAt: result.processedAt,
              saran: result.saran,
            }
          : prev,
      )
      setSelectedArticle((prev) =>
        prev && prev.id === articleId
          ? { ...prev, saranStatus: result.status }
          : prev,
      )
      setArticlesResult((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === articleId ? { ...item, saranStatus: result.status } : item,
        ),
      }))
    } catch (error) {
      if (requestId !== detailSeqRef.current) return
      setSaranActionError(
        getErrorMessage(error, 'Failed to generate Saran for this Article.'),
      )
      try {
        const refreshed = await getArticleFn({ data: { id: articleId } })
        if (requestId === detailSeqRef.current) {
          setArticleDetail(refreshed)
          setArticlesResult((prev) => ({
            ...prev,
            items: prev.items.map((item) =>
              item.id === articleId
                ? { ...item, saranStatus: refreshed.saranStatus }
                : item,
            ),
          }))
        }
      } catch {
        // Keep existing detail state if refresh fails
      }
    } finally {
      if (requestId === detailSeqRef.current) {
        setIsGeneratingSaran(false)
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
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Articles</h1>
          <p className="text-sm text-muted-foreground">
            Search, filter, and inspect collected Articles from {feeds.length}{' '}
            {feeds.length === 1 ? 'Feed' : 'Feeds'}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 text-sm text-muted-foreground">
          <span>
            {articlesResult.totalCount}{' '}
            {articlesResult.totalCount === 1 ? 'Article' : 'Articles'} matched
          </span>
          {isLoading && (
            <span className="font-mono text-xs text-primary">Loading...</span>
          )}
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="sm" asChild>
              <a
                href={buildSaranExportUrl('csv', filters)}
                download="saran-dataset.csv"
              >
                <Download />
                Export CSV
              </a>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <a
                href={buildSaranExportUrl('jsonl', filters)}
                download="saran-dataset.jsonl"
              >
                <Download />
                Export JSONL
              </a>
            </Button>
          </div>
          <Button
            type="button"
            variant="default"
            size="sm"
            disabled={isBatchGeneratingSaran}
            onClick={() => void startBatchGeneration()}
          >
            <Sparkles
              className={`h-3.5 w-3.5 ${isBatchGeneratingSaran ? 'animate-pulse' : ''}`}
            />
            {isBatchGeneratingSaran ? 'Generating Saran...' : 'Generate Saran'}
          </Button>
        </div>
      </div>

      {(saranBatch.status !== 'idle' || saranBatchLoadError) && (
        <section
          aria-label="Saran batch progress"
          className="space-y-2 border border-border bg-secondary/30 p-3 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-3 font-mono">
              <span className="font-medium text-foreground">
                {saranBatch.total === 0 && saranBatch.status === 'completed'
                  ? 'No pending Articles to process.'
                  : `Saran Batch: ${saranBatch.processed} / ${saranBatch.total} processed`}
              </span>
              {saranBatch.total > 0 && (
                <>
                  <span className="text-foreground">
                    {saranBatch.completedCount} completed
                  </span>
                  <span className="text-muted-foreground">
                    {saranBatch.noProblemCount} no_problem
                  </span>
                  <span
                    className={
                      saranBatch.errorCount > 0
                        ? 'text-destructive'
                        : 'text-muted-foreground'
                    }
                  >
                    {saranBatch.errorCount} error
                  </span>
                </>
              )}
            </div>
            {!isBatchGeneratingSaran && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={clearSaranBatchProgress}
              >
                Dismiss
              </Button>
            )}
          </div>
          {saranBatch.rateLimitMessage && (
            <p
              role="alert"
              className="border border-destructive/50 bg-destructive/10 px-3 py-2 text-destructive"
            >
              {saranBatch.rateLimitMessage}
            </p>
          )}
          {saranBatchLoadError && (
            <p
              role="alert"
              className="border border-destructive/50 bg-destructive/10 px-3 py-2 text-destructive"
            >
              {saranBatchLoadError}
            </p>
          )}
        </section>
      )}

      <Card>
        <CardHeader className="border-b border-border">
          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-wrap items-center gap-2"
          >
              <div className="flex min-w-[200px] flex-1 items-center gap-1.5">
                <input
                  id="article-search"
                  type="search"
                  aria-label="Search Articles"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search title, content, or author..."
                  className={`${INPUT_CLASS} w-full`}
                />
                <Button type="submit" size="sm" disabled={isLoading}>
                  <Search />
                  Search
                </Button>
              </div>

              <select
                id="article-feed"
                aria-label="Feed"
                value={filters.feedId}
                onChange={(e) => updateAndFetch({ feedId: e.target.value })}
                className={`${INPUT_CLASS} w-auto max-w-[160px]`}
              >
                <option value="">All Feeds</option>
                {feeds.map((feed) => (
                  <option key={feed.id} value={String(feed.id)}>
                    {feed.title}
                  </option>
                ))}
              </select>

              <select
                id="article-saran-status"
                aria-label="Saran Status"
                value={filters.saranStatus}
                onChange={(e) =>
                  updateAndFetch({
                    saranStatus: e.target.value as SaranStatusFilter,
                  })
                }
                className={`${INPUT_CLASS} w-auto`}
              >
                <option value="all">All Statuses</option>
                <option value="pending">pending</option>
                <option value="completed">completed</option>
                <option value="no_problem">no_problem</option>
                <option value="error">error</option>
              </select>

              <div className="flex items-center gap-1.5">
                <span className="text-xs text-muted-foreground">From</span>
                <input
                  id="article-from"
                  type="date"
                  aria-label="From Date"
                  value={filters.from}
                  onChange={(e) => updateAndFetch({ from: e.target.value })}
                  className={`${INPUT_CLASS} w-auto`}
                />
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-xs text-muted-foreground">To</span>
                <input
                  id="article-to"
                  type="date"
                  aria-label="To Date"
                  value={filters.to}
                  onChange={(e) => updateAndFetch({ to: e.target.value })}
                  className={`${INPUT_CLASS} w-auto`}
                />
              </div>

              <select
                id="article-sort-by"
                aria-label="Sort By"
                value={filters.sortBy}
                onChange={(e) =>
                  updateAndFetch({
                    sortBy: e.target.value as ArticleSortField,
                  })
                }
                className={`${INPUT_CLASS} w-auto`}
              >
                <option value="publishedAt">Published date</option>
                <option value="collectedAt">Collected date</option>
              </select>

              <select
                id="article-sort-order"
                aria-label="Sort Order"
                value={filters.sortOrder}
                onChange={(e) =>
                  updateAndFetch({
                    sortOrder: e.target.value as SortDirection,
                  })
                }
                className={`${INPUT_CLASS} w-auto`}
              >
                <option value="desc">Newest first</option>
                <option value="asc">Oldest first</option>
              </select>

              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleClearFilters}
                  disabled={isLoading}
                >
                  <X />
                  Clear filters
                </Button>
              )}
            </form>
        </CardHeader>
        <CardContent className="pt-5">
          {listError && (
            <p
              role="alert"
              className="mb-4 border border-destructive/50 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {listError}
            </p>
          )}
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
                          <Badge
                            variant={getSaranBadgeVariant(article.saranStatus)}
                          >
                            {article.saranStatus}
                          </Badge>
                          {article.author && (
                            <span className="text-xs font-medium text-muted-foreground">
                              {article.author}
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-xs text-muted-foreground">
                          {formatGmt8Timestamp(
                            article.publishedAt ?? article.collectedAt,
                            'Unknown date',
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
                  <Badge
                    variant={getSaranBadgeVariant(activeDrawerMeta.saranStatus)}
                  >
                    {activeDrawerMeta.saranStatus}
                  </Badge>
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
                      {formatGmt8Timestamp(
                        activeDrawerMeta.publishedAt,
                        'Unknown date',
                      )}
                    </span>
                  )}
                  <span>
                    Collected:{' '}
                    {formatGmt8Timestamp(
                      activeDrawerMeta.collectedAt,
                      'Unknown date',
                    )}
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
                <div className="space-y-6">
                  <section
                    aria-label="Saran"
                    className="space-y-3 border border-border bg-muted/20 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                          Saran
                        </h3>
                        <span className="font-mono text-xs text-muted-foreground">
                          {articleDetail.saran.length} saved
                        </span>
                      </div>

                      {articleDetail.saranStatus === 'pending' && (
                        <Button
                          type="button"
                          size="sm"
                          disabled={isGeneratingSaran}
                          onClick={() =>
                            void handleGenerateSaran(articleDetail.id, false)
                          }
                        >
                          <Sparkles />
                          {isGeneratingSaran
                            ? 'Generating...'
                            : 'Generate Saran'}
                        </Button>
                      )}

                      {articleDetail.saranStatus === 'error' && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={isGeneratingSaran}
                          onClick={() =>
                            void handleGenerateSaran(articleDetail.id, true)
                          }
                        >
                          <RotateCw />
                          {isGeneratingSaran ? 'Retrying...' : 'Retry'}
                        </Button>
                      )}
                    </div>

                    {saranActionError && (
                      <p
                        role="alert"
                        className="border border-destructive/50 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                      >
                        {saranActionError}
                      </p>
                    )}

                    {articleDetail.saranStatus === 'error' &&
                      articleDetail.saranError && (
                        <p className="border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                          {articleDetail.saranError}
                        </p>
                      )}

                    {articleDetail.saranStatus === 'no_problem' && (
                      <p className="text-xs text-muted-foreground">
                        No public or civic problem found in this Article.
                      </p>
                    )}

                    {articleDetail.saranStatus === 'pending' &&
                      articleDetail.saran.length === 0 && (
                        <p className="text-xs text-muted-foreground">
                          Not processed yet. Click Generate Saran to extract
                          citizen suggestions from this Article.
                        </p>
                      )}

                    {articleDetail.saran.length > 0 && (
                      <ul className="space-y-3">
                        {articleDetail.saran.map((item) => (
                          <li
                            key={item.id}
                            className="space-y-2 border border-border bg-card p-3 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <Badge variant="outline">{item.persona}</Badge>
                            </div>
                            <p className="text-sm font-medium text-foreground">
                              {item.saran}
                            </p>
                            <p className="text-muted-foreground">
                              <span className="font-semibold text-foreground">
                                Masalah:
                              </span>{' '}
                              {item.masalah}
                            </p>
                            <blockquote className="border-l-2 border-primary pl-2.5 italic text-muted-foreground">
                              “{item.buktiKutipan}”
                            </blockquote>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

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
