import * as React from 'react'
import {
  Link,
  useNavigate,
  useRouter,
  useRouterState,
} from '@tanstack/react-router'
import {
  History,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Moon,
  Newspaper,
  Rss,
  ScanSearch,
  Sparkles,
  Sun,
  Tags,
  Users,
  X,
} from 'lucide-react'
import { Toaster } from 'sonner'
import { Button } from '@/components/ui/button'
import { useTheme } from '@/components/theme-provider'
import { cn } from '@/lib/utils'
import { logoutFn } from '@/server/auth'

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/feeds', label: 'Feeds', icon: Rss },
  { to: '/articles', label: 'Articles', icon: Newspaper },
  { to: '/saran', label: 'Saran', icon: Sparkles },
  { to: '/topics', label: 'Topics', icon: Tags },
  { to: '/similarity', label: 'Similarity', icon: ScanSearch },
  { to: '/history', label: 'History', icon: History },
  { to: '/sinta-authors', label: 'SINTA Authors', icon: Users },
] as const

function NavLinks({
  pathname,
  resolvedPathname,
  isNavigating,
  variant,
}: {
  pathname: string
  resolvedPathname?: string
  isNavigating: boolean
  variant: 'desktop' | 'mobile'
}) {
  const activePathname = resolvedPathname ?? pathname

  return (
    <>
      {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
        const isActive =
          to === '/'
            ? activePathname === '/'
            : activePathname.startsWith(to)
        const isPendingDestination =
          isNavigating &&
          (to === '/' ? pathname === '/' : pathname.startsWith(to))

        return (
          <Link
            key={to}
            to={to}
            aria-busy={isPendingDestination ? true : undefined}
            className={cn(
              'flex items-center text-sm font-medium transition-colors',
              variant === 'desktop'
                ? 'gap-2 px-3 py-2 border-b-2'
                : 'gap-3 px-4 py-3 border-l-4',
              isActive
                ? variant === 'desktop'
                  ? 'border-primary text-foreground bg-secondary/60'
                  : 'border-primary bg-secondary text-foreground'
                : isPendingDestination
                  ? 'border-transparent text-foreground bg-secondary/40'
                  : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-secondary/40',
            )}
          >
            {isPendingDestination ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Icon className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{label}</span>
          </Link>
        )
      })}
    </>
  )
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const router = useRouter()
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false)
  const [isLoggingOut, setIsLoggingOut] = React.useState(false)
  const pathname = useRouterState({
    select: (s) => s.location.pathname,
  })
  const resolvedPathname = useRouterState({
    select: (s) => s.resolvedLocation?.pathname,
  })
  const isNavigating = useRouterState({
    select: (s) => s.status === 'pending' || Boolean(s.isLoading),
  })

  const isLoginRoute = pathname === '/login'
  const isDashboardRoute = pathname === '/'
  const isTopicsRoute = pathname.startsWith('/topics')
  const isSimilarityRoute = pathname.startsWith('/similarity')
  const isFullHeightRoute = isDashboardRoute || isTopicsRoute || isSimilarityRoute

  React.useEffect(() => {
    setMobileMenuOpen(false)
  }, [pathname])

  async function handleLogout() {
    setIsLoggingOut(true)
    try {
      await logoutFn()
      await router.invalidate()
      await navigate({ to: '/login' })
    } finally {
      setIsLoggingOut(false)
    }
  }

  return (
    <div
      className={cn(
        'min-h-screen flex flex-col bg-background text-foreground',
        isFullHeightRoute && 'lg:h-screen lg:overflow-hidden',
      )}
    >
      <header className="sticky top-0 z-40 border-b border-border bg-card">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              to="/"
              className="flex items-center gap-2.5 font-semibold tracking-tight text-foreground hover:text-primary transition-colors"
            >
              <span className="flex h-7 w-7 items-center justify-center bg-primary text-primary-foreground">
                <Rss className="h-4 w-4" />
              </span>
              <span className="text-sm sm:text-base">RSS Collector</span>
            </Link>

            {!isLoginRoute && (
              <nav
                aria-label="Primary navigation"
                className="hidden md:flex items-center gap-1"
              >
                <NavLinks
                  pathname={pathname}
                  resolvedPathname={resolvedPathname}
                  isNavigating={isNavigating}
                  variant="desktop"
                />
              </nav>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={toggleTheme}
              aria-label={
                theme === 'dark'
                  ? 'Switch to light mode'
                  : 'Switch to dark mode'
              }
              title={
                theme === 'dark'
                  ? 'Switch to light mode'
                  : 'Switch to dark mode'
              }
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-primary" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </Button>

            {!isLoginRoute && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleLogout}
                disabled={isLoggingOut}
                aria-label="Logout"
                className="gap-1.5"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">
                  {isLoggingOut ? 'Logging out...' : 'Logout'}
                </span>
              </Button>
            )}

            {!isLoginRoute && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="md:hidden"
                onClick={() => setMobileMenuOpen((open) => !open)}
                aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={mobileMenuOpen}
              >
                {mobileMenuOpen ? (
                  <X className="h-4 w-4" />
                ) : (
                  <Menu className="h-4 w-4" />
                )}
              </Button>
            )}
          </div>
        </div>

        {!isLoginRoute && mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="border-t border-border bg-card md:hidden"
          >
            <div className="flex flex-col divide-y divide-border">
              <NavLinks
                pathname={pathname}
                resolvedPathname={resolvedPathname}
                isNavigating={isNavigating}
                variant="mobile"
              />
            </div>
          </nav>
        )}
      </header>

      <main
        className={cn(
          'flex-1 flex flex-col mx-auto w-full max-w-7xl px-4 py-6 sm:px-6',
          isFullHeightRoute && 'lg:min-h-0',
        )}
      >
        {isNavigating ? (
          <div
            role="status"
            aria-label="Loading page..."
            className="flex flex-1 items-center justify-center"
          >
            <Loader2
              className="h-8 w-8 animate-spin text-muted-foreground"
              aria-hidden="true"
            />
            <span className="sr-only">Loading page...</span>
          </div>
        ) : (
          children
        )}
      </main>

      {!isLoginRoute && (
        <Toaster
          position="bottom-right"
          theme={theme}
          expand
          gap={8}
          offset={16}
          toastOptions={{
            classNames: {
              toast: '!flex !justify-end !bg-transparent !border-0 !shadow-none !p-0',
            },
          }}
        />
      )}
    </div>
  )
}
