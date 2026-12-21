import type * as React from 'react'
import { cn } from '@/lib/utils'

interface PageHeaderProps {
  title: string
  description: React.ReactNode
  children?: React.ReactNode
  className?: string
  actionsClassName?: string
}

/**
 * Shared page header displaying a title, description, and optional right-hand
 * metadata or action controls.
 */
export function PageHeader({
  title,
  description,
  children,
  className,
  actionsClassName,
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-4',
        className,
      )}
    >
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {children ? (
        <div
          className={cn(
            'flex flex-wrap items-center gap-2.5 text-sm text-muted-foreground',
            actionsClassName,
          )}
        >
          {children}
        </div>
      ) : null}
    </div>
  )
}
