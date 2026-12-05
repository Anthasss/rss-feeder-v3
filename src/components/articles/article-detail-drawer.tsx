import * as React from 'react'
import { ExternalLink, X } from 'lucide-react'
import { ArticleSaranSection } from '@/components/article-saran-section'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { SaranStatus } from '@/db/schema'
import { formatGmt8Timestamp } from '@/lib/date-time'
import { getErrorMessage } from '@/lib/error'
import { toSafeHttpUrl } from '@/lib/http-url'
import {
  getArticleFn,
  type ArticleDetail,
  type ArticleListItem,
} from '@/server/articles'
import { generateArticleSaranFn } from '@/server/saran'
import {
  getSaranBadgeClassName,
  getSaranBadgeVariant,
} from './article-helpers'

interface ArticleDetailDrawerProps {
  article: ArticleListItem
  onClose: () => void
  onSaranStatusUpdated: (articleId: number, status: SaranStatus) => void
}

/**
 * Slide-over Article detail drawer that owns detail loading, Escape dismissal,
 * and per-Article Saran generation/retry, notifying the page when Saran status changes.
 */
export function ArticleDetailDrawer({
  article,
  onClose,
  onSaranStatusUpdated,
}: ArticleDetailDrawerProps) {
  const [articleDetail, setArticleDetail] =
    React.useState<ArticleDetail | null>(null)
  const [isDetailLoading, setIsDetailLoading] = React.useState(true)
  const [detailError, setDetailError] = React.useState<string | null>(null)
  const [isGeneratingSaran, setIsGeneratingSaran] = React.useState(false)
  const [saranActionError, setSaranActionError] = React.useState<string | null>(
    null,
  )
  const detailSeqRef = React.useRef(0)

  React.useEffect(() => {
    const requestId = ++detailSeqRef.current
    setArticleDetail(null)
    setDetailError(null)
    setSaranActionError(null)
    setIsGeneratingSaran(false)
    setIsDetailLoading(true)

    getArticleFn({ data: { id: article.id } })
      .then((detail) => {
        if (requestId === detailSeqRef.current) {
          setArticleDetail(detail)
        }
      })
      .catch((error: unknown) => {
        if (requestId === detailSeqRef.current) {
          setDetailError(
            getErrorMessage(error, 'Failed to load Article content.'),
          )
        }
      })
      .finally(() => {
        if (requestId === detailSeqRef.current) {
          setIsDetailLoading(false)
        }
      })

    return () => {
      detailSeqRef.current += 1
    }
  }, [article.id])

  React.useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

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
      onSaranStatusUpdated(articleId, result.status)
    } catch (error) {
      if (requestId !== detailSeqRef.current) return
      setSaranActionError(
        getErrorMessage(error, 'Failed to generate Saran for this Article.'),
      )
      try {
        const refreshed = await getArticleFn({ data: { id: articleId } })
        if (requestId === detailSeqRef.current) {
          setArticleDetail(refreshed)
          onSaranStatusUpdated(articleId, refreshed.saranStatus)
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

  const activeMeta = articleDetail ?? article
  const safeUrl = toSafeHttpUrl(activeMeta.url)

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70"
      onClick={onClose}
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
              <Badge>{activeMeta.feedTitle}</Badge>
              <Badge
                variant={getSaranBadgeVariant(activeMeta.saranStatus)}
                className={getSaranBadgeClassName(activeMeta.saranStatus)}
              >
                {activeMeta.saranStatus}
              </Badge>
              {activeMeta.author && (
                <span className="text-xs font-medium text-muted-foreground">
                  {activeMeta.author}
                </span>
              )}
            </div>
            <h2
              id="article-drawer-title"
              className="text-lg font-semibold leading-snug tracking-tight text-foreground"
            >
              {activeMeta.title}
            </h2>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-muted-foreground">
              {activeMeta.publishedAt && (
                <span>
                  Published:{' '}
                  {formatGmt8Timestamp(activeMeta.publishedAt, 'Unknown date')}
                </span>
              )}
              <span>
                Collected:{' '}
                {formatGmt8Timestamp(activeMeta.collectedAt, 'Unknown date')}
              </span>
            </div>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            <X />
            Close
          </Button>
        </div>

        {safeUrl && (
          <div className="border-b border-border bg-muted/40 px-5 py-2.5">
            <a
              href={safeUrl}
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
              <ArticleSaranSection
                articleId={articleDetail.id}
                saranStatus={articleDetail.saranStatus}
                saranError={articleDetail.saranError}
                saran={articleDetail.saran}
                isGenerating={isGeneratingSaran}
                actionError={saranActionError}
                onGenerate={(articleId, retry) =>
                  void handleGenerateSaran(articleId, retry)
                }
              />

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
  )
}
