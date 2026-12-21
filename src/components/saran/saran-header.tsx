import { PageHeader } from '@/components/page-header'

interface SaranHeaderProps {
  totalCount: number
  isLoading: boolean
}

/**
 * Page header displaying Saran summary count and loading indicator.
 */
export function SaranHeader({ totalCount, isLoading }: SaranHeaderProps) {
  return (
    <PageHeader
      title="Saran"
      description="Browse generated citizen-style Saran, underlying problems, and verbatim quotes."
    >
      <span>{totalCount} Saran recorded</span>
      {isLoading && (
        <span className="font-mono text-xs text-primary">Loading...</span>
      )}
    </PageHeader>
  )
}
