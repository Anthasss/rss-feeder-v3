interface SaranHeaderProps {
  totalCount: number
  isLoading: boolean
}

/**
 * Page header displaying Saran summary count and loading indicator.
 */
export function SaranHeader({ totalCount, isLoading }: SaranHeaderProps) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Saran</h1>
        <p className="text-sm text-muted-foreground">
          Browse generated citizen-style Saran, underlying problems, and
          verbatim quotes.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2.5 text-sm text-muted-foreground">
        <span>{totalCount} Saran recorded</span>
        {isLoading && (
          <span className="font-mono text-xs text-primary">Loading...</span>
        )}
      </div>
    </div>
  )
}
