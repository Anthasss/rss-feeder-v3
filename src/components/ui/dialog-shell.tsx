import type * as React from 'react'
import { cn } from '@/lib/utils'

interface DialogShellProps {
  labelledBy: string
  children: React.ReactNode
  maxWidthClassName?: string
  className?: string
  onBackdropClick?: () => void
}

/**
 * Shared sharp-edged modal dialog backdrop and accessible `role="dialog"` container.
 */
export function DialogShell({
  labelledBy,
  children,
  maxWidthClassName = 'max-w-lg',
  className,
  onBackdropClick,
}: DialogShellProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={
        onBackdropClick
          ? (e) => {
              if (e.target === e.currentTarget) {
                onBackdropClick()
              }
            }
          : undefined
      }
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className={cn(
          'w-full rounded-none border border-border bg-card text-card-foreground shadow-lg',
          maxWidthClassName,
          className,
        )}
      >
        {children}
      </div>
    </div>
  )
}
