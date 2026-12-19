import * as React from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, CheckCircle2, X } from 'lucide-react'
import { useToastStackContainer } from '@/components/app-shell'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { SaranDeleteResult } from '@/server/saran-core'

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
 * Result toast for Manual Saran deletion. Portals into the shared bottom-right
 * toast stack when hosted by AppShell, otherwise fixes itself to the same
 * corner. Auto-dismisses after five seconds and can be closed manually.
 */
export function DeleteSaranResultToast({
  result,
  onDismiss,
  className,
}: DeleteSaranResultToastProps) {
  const toastStackContainer = useToastStackContainer()
  const onDismissRef = React.useRef(onDismiss)

  React.useEffect(() => {
    onDismissRef.current = onDismiss
  })

  React.useEffect(() => {
    const timer = setTimeout(
      () => onDismissRef.current(),
      DELETE_SARAN_TOAST_AUTO_DISMISS_MS,
    )
    return () => clearTimeout(timer)
  }, [result])

  const hasMissing = result.missingIds.length > 0
  const Icon = hasMissing ? AlertTriangle : CheckCircle2

  const toast = (
    <section
      role="status"
      aria-label="Saran deletion result"
      className={cn(
        'pointer-events-auto w-[min(24rem,calc(100vw-2rem))] rounded-none border border-border bg-card p-3 text-xs shadow-lg',
        !toastStackContainer && 'fixed bottom-4 right-4 z-40',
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

  return toastStackContainer
    ? createPortal(toast, toastStackContainer)
    : toast
}
