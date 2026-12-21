import { toast } from 'sonner'
import { AlertTriangle, CheckCircle2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { SaranDeleteResult } from '@/server/saran-core'

export const DELETE_SARAN_TOAST_ID = 'delete-saran-result'
export const DELETE_SARAN_TOAST_AUTO_DISMISS_MS = 5000

interface DeleteSaranResultToastProps {
  result: SaranDeleteResult
  onDismiss: () => void
  className?: string
}

function buildResultMessage({
  deletedIds,
  missingIds,
}: SaranDeleteResult): string {
  const deleted = deletedIds.length
  const missing = missingIds.length

  if (missing === 0) {
    return `Deleted ${deleted} Saran.`
  }

  const gone = `${missing} ${missing === 1 ? 'was' : 'were'} already gone.`
  if (deleted === 0) {
    return `No Saran deleted. ${gone}`
  }

  return `Deleted ${deleted} of ${deleted + missing} Saran. ${gone}`
}

/**
 * Presentational result toast card for Manual Saran deletion.
 */
export function DeleteSaranResultToast({
  result,
  onDismiss,
  className,
}: DeleteSaranResultToastProps) {
  const hasMissing = result.missingIds.length > 0
  const Icon = hasMissing ? AlertTriangle : CheckCircle2

  return (
    <section
      role="status"
      aria-label="Saran deletion result"
      className={cn(
        'pointer-events-auto w-[min(24rem,calc(100vw-2rem))] rounded-none border border-border bg-card p-3 text-xs shadow-lg',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 pt-1">
          <Icon
            className={cn(
              'mt-0.5 h-3.5 w-3.5 shrink-0',
              hasMissing ? 'text-destructive' : 'text-primary',
            )}
            aria-hidden="true"
          />
          <p className="font-medium text-foreground">
            {buildResultMessage(result)}
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onDismiss}
          aria-label="Dismiss"
          title="Dismiss"
          className="h-7 w-7 shrink-0 p-0"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </div>
    </section>
  )
}

/**
 * Shows the Manual Saran deletion result in the shared root Sonner Toaster.
 * Auto-dismisses after five seconds and can be closed manually.
 */
export function showDeleteSaranResultToast(result: SaranDeleteResult) {
  return toast.custom(
    (id) => (
      <DeleteSaranResultToast
        result={result}
        onDismiss={() => toast.dismiss(id)}
      />
    ),
    {
      id: DELETE_SARAN_TOAST_ID,
      duration: DELETE_SARAN_TOAST_AUTO_DISMISS_MS,
    },
  )
}
