import { RotateCw, Sparkles } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { SaranStatus } from '@/db/schema'
import type { SaranItemDto } from '@/server/saran'

export interface ArticleSaranSectionProps {
  articleId: number
  saranStatus: SaranStatus
  saranError: string | null
  saran: SaranItemDto[]
  isGenerating: boolean
  actionError: string | null
  onGenerate: (articleId: number, retry: boolean) => void
}

/**
 * Renders the Saran extraction controls, status messages, and saved Saran list
 * inside the Article detail drawer.
 */
export function ArticleSaranSection({
  articleId,
  saranStatus,
  saranError,
  saran,
  isGenerating,
  actionError,
  onGenerate,
}: ArticleSaranSectionProps) {
  return (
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
            {saran.length} saved
          </span>
        </div>

        {saranStatus === 'pending' && (
          <Button
            type="button"
            size="sm"
            disabled={isGenerating}
            onClick={() => onGenerate(articleId, false)}
          >
            <Sparkles />
            {isGenerating ? 'Generating...' : 'Generate Saran'}
          </Button>
        )}

        {saranStatus === 'error' && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isGenerating}
            onClick={() => onGenerate(articleId, true)}
          >
            <RotateCw />
            {isGenerating ? 'Retrying...' : 'Retry'}
          </Button>
        )}
      </div>

      {actionError && (
        <p
          role="alert"
          className="border border-destructive/50 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {actionError}
        </p>
      )}

      {saranStatus === 'error' && saranError && (
        <p className="border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {saranError}
        </p>
      )}

      {saranStatus === 'no_problem' && (
        <p className="text-xs text-muted-foreground">
          No public or civic problem found in this Article.
        </p>
      )}

      {saranStatus === 'pending' && saran.length === 0 && (
        <p className="text-xs text-muted-foreground">
          Not processed yet. Click Generate Saran to extract Saran from this
          Article.
        </p>
      )}

      {saran.length > 0 && (
        <ul className="space-y-3">
          {saran.map((item) => (
            <li
              key={item.id}
              className="space-y-2 border border-border bg-card p-3 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge variant="outline">{item.persona}</Badge>
              </div>
              <p className="text-sm font-medium text-foreground">{item.saran}</p>
              <p className="text-muted-foreground">
                <span className="font-semibold text-foreground">Masalah:</span>{' '}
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
  )
}
