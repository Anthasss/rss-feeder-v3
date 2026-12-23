import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface LoadingSpinnerProps {
  label?: string
  className?: string
}

/**
 * Centered, announced loading indicator used in place of a table or list.
 */
export function LoadingSpinner({
  label = 'Loading...',
  className,
}: LoadingSpinnerProps) {
  return (
    <div
      role="status"
      aria-label={label}
      className={cn('flex items-center justify-center p-10', className)}
    >
      <Loader2
        className="h-8 w-8 animate-spin text-muted-foreground"
        aria-hidden="true"
      />
      <span className="sr-only">{label}</span>
    </div>
  )
}
