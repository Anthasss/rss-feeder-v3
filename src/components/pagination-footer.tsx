import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CardFooter } from '@/components/ui/card'
import { cn } from '@/lib/utils'

interface PaginationFooterProps {
  page: number
  pageSize: number
  totalCount: number
  totalPages: number
  isLoading: boolean
  onPageChange: (page: number) => void
  variant?: 'card' | 'inline'
  showIcons?: boolean
  summaryClassName?: string
}

/**
 * Shared server-side pagination footer displaying item range, page count,
 * and Previous/Next navigation controls.
 */
export function PaginationFooter({
  page,
  pageSize,
  totalCount,
  totalPages,
  isLoading,
  onPageChange,
  variant = 'card',
  showIcons = false,
  summaryClassName,
}: PaginationFooterProps) {
  if (totalPages <= 0) return null

  const rangeStart = totalCount === 0 ? 0 : (page - 1) * pageSize + 1
  const rangeEnd = Math.min(page * pageSize, totalCount)

  const content = (
    <>
      <div className={cn('text-xs text-muted-foreground', summaryClassName)}>
        Showing {rangeStart}–{rangeEnd} of {totalCount} · Page {page} of{' '}
        {totalPages}
      </div>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isLoading || page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          {showIcons && <ChevronLeft />}
          Previous
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isLoading || page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
          {showIcons && <ChevronRight />}
        </Button>
      </div>
    </>
  )

  if (variant === 'inline') {
    return (
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        {content}
      </div>
    )
  }

  return (
    <CardFooter className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
      {content}
    </CardFooter>
  )
}
