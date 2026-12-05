import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatGmt8Timestamp } from '@/lib/date-time'
import type { ArticleListItem, ListArticlesResult } from '@/server/articles'
import {
  buildExcerpt,
  getSaranBadgeClassName,
  getSaranBadgeVariant,
} from './article-helpers'

interface ArticleListProps {
  articlesResult: ListArticlesResult
  isLoading: boolean
  listError: string | null
  onSelectArticle: (article: ArticleListItem) => void
  onPageChange: (nextPage: number) => void
}

/**
 * Renders the paginated Article list, empty state, and list-level error banner.
 */
export function ArticleList({
  articlesResult,
  isLoading,
  listError,
  onSelectArticle,
  onPageChange,
}: ArticleListProps) {
  const rangeStart =
    articlesResult.totalCount === 0
      ? 0
      : (articlesResult.page - 1) * articlesResult.pageSize + 1
  const rangeEnd = Math.min(
    articlesResult.page * articlesResult.pageSize,
    articlesResult.totalCount,
  )

  return (
    <>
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
          No Articles found. Try adjusting your filters or run a Fetch Run to
          collect Articles.
        </div>
      ) : (
        <ul className="divide-y divide-border border border-border">
          {articlesResult.items.map((article: ArticleListItem) => {
            const excerpt = buildExcerpt(article.contentText)
            return (
              <li key={article.id}>
                <button
                  type="button"
                  onClick={() => onSelectArticle(article)}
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
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">
                        {formatGmt8Timestamp(
                          article.publishedAt ?? article.collectedAt,
                          'Unknown date',
                        )}
                      </span>
                      <Badge
                        variant={getSaranBadgeVariant(article.saranStatus)}
                        className={getSaranBadgeClassName(article.saranStatus)}
                      >
                        {article.saranStatus}
                      </Badge>
                    </div>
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
            Showing {rangeStart}–{rangeEnd} of {articlesResult.totalCount} · Page{' '}
            {articlesResult.page} of {articlesResult.totalPages}
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onPageChange(articlesResult.page - 1)}
              disabled={isLoading || articlesResult.page <= 1}
            >
              <ChevronLeft />
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onPageChange(articlesResult.page + 1)}
              disabled={
                isLoading || articlesResult.page >= articlesResult.totalPages
              }
            >
              Next
              <ChevronRight />
            </Button>
          </div>
        </div>
      )}
    </>
  )
}
