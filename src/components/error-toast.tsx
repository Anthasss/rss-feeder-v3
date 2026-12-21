import { AlertTriangle, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'

export const ERROR_TOAST_AUTO_DISMISS_MS = 6000

interface ErrorToastProps {
  message: string
  onDismiss: () => void
}

/**
 * Presentational destructive toast card for transient errors.
 */
export function ErrorToast({ message, onDismiss }: ErrorToastProps) {
  return (
    <section
      role="alert"
      aria-label="Error"
      className="pointer-events-auto w-[min(24rem,calc(100vw-2rem))] rounded-none border border-destructive/50 bg-card p-3 text-xs shadow-lg"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 pt-1">
          <AlertTriangle
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive"
            aria-hidden="true"
          />
          <p className="font-medium text-foreground">{message}</p>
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
 * Shows a transient error in the shared root Sonner Toaster. Identical
 * messages replace each other unless a stable `id` is provided.
 */
export function showErrorToast(message: string, options?: { id?: string }) {
  return toast.custom(
    (id) => <ErrorToast message={message} onDismiss={() => toast.dismiss(id)} />,
    {
      id: options?.id ?? message,
      duration: ERROR_TOAST_AUTO_DISMISS_MS,
    },
  )
}
