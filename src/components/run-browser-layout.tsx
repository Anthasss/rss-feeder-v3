import type * as React from 'react'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'

interface RunBrowserLayoutProps {
  title: string
  description: string
  isLoadingRun: boolean
  canRefresh: boolean
  onRefresh: () => void
  loadError: string | null
  mainContent: React.ReactNode
  sidebar: React.ReactNode
}

/**
 * Shared two-column layout for run-browsing pages: header with refresh
 * controls, scrollable main content, and a fixed sidebar.
 */
export function RunBrowserLayout({
  title,
  description,
  isLoadingRun,
  canRefresh,
  onRefresh,
  loadError,
  mainContent,
  sidebar,
}: RunBrowserLayoutProps) {
  return (
    <div className="flex-1 flex flex-col min-h-0 space-y-6">
      {loadError && (
        <div
          role="alert"
          className="border border-destructive bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {loadError}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,22rem)] lg:flex-1 lg:min-h-0">
        <div className="min-w-0 space-y-4 lg:space-y-6 lg:overflow-y-auto lg:pr-1">
          <PageHeader
            title={title}
            description={description}
            actionsClassName="gap-3"
          >
            {isLoadingRun && (
              <span className="font-mono text-xs text-primary">Loading...</span>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRefresh}
              disabled={!canRefresh}
            >
              Refresh
            </Button>
          </PageHeader>

          {mainContent}
        </div>
        <div className="lg:overflow-hidden flex flex-col min-h-0">{sidebar}</div>
      </div>
    </div>
  )
}
