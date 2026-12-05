import { PaginationFooter } from '@/components/pagination-footer'
import { Badge } from '@/components/ui/badge'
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

      <PaginationFooter
        page={articlesResult.page}
        pageSize={articlesResult.pageSize}
        totalCount={articlesResult.totalCount}
        totalPages={articlesResult.totalPages}
        isLoading={isLoading}
        onPageChange={onPageChange}
        variant="inline"
        showIcons
        summaryClassName="font-mono"
      />
    </>
  )
}
