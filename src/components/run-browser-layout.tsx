import type * as React from 'react'

interface RunBrowserLayoutProps {
  mainContent: React.ReactNode
  sidebar: React.ReactNode
}

/**
 * Shared two-column layout for run-browsing pages: scrollable main content
 * and a fixed sidebar.
 */
export function RunBrowserLayout({
  mainContent,
  sidebar,
}: RunBrowserLayoutProps) {
  return (
    <div className="flex-1 flex flex-col min-h-0 space-y-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,22rem)] lg:flex-1 lg:min-h-0">
        <div className="min-w-0 space-y-4 lg:space-y-6 lg:overflow-y-auto lg:pr-1">
          {mainContent}
        </div>
        <div className="lg:overflow-hidden flex flex-col min-h-0">{sidebar}</div>
      </div>
    </div>
  )
}
