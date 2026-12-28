import * as React from 'react'
import {
  Link,
  useNavigate,
  useRouter,
  useRouterState,
} from '@tanstack/react-router'
import {
  BookOpen,
  History,
  LayoutDashboard,
  Loader2,
  LogOut,
  Newspaper,
  Rss,
  ScanSearch,
  Sparkles,
  Tags,
  UserPen,
  Users,
} from 'lucide-react'
import { Toaster } from 'sonner'
import { ThemeToggle } from '@/components/theme-toggle'
import { Button } from '@/components/ui/button'
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar'
import { useTheme } from '@/components/theme-provider'
import { cn } from '@/lib/utils'
import { logoutFn } from '@/server/auth'

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/feeds', label: 'Feeds', icon: Rss },
  { to: '/articles', label: 'Articles', icon: Newspaper },
  { to: '/feed-history', label: 'Feed History', icon: History },
  { to: '/personas', label: 'Personas', icon: UserPen },
  { to: '/saran', label: 'Saran', icon: Sparkles },
  { to: '/sinta-authors', label: 'SINTA Authors', icon: Users },
  {
    to: '/publications',
    label: 'Publications',
    pageTitle: 'SINTA Publications',
    icon: BookOpen,
  },
  { to: '/topics', label: 'Topics', pageTitle: 'Topic Runs', icon: Tags },
  {
    to: '/similarity',
    label: 'Similarity',
    pageTitle: 'Similarity Analysis',
    icon: ScanSearch,
  },
] as const

function resolvePageTitle(pathname: string): string | undefined {
  let match: (typeof NAV_ITEMS)[number] | undefined

  for (const entry of NAV_ITEMS) {
    const matches =
      entry.to === '/'
        ? pathname === '/'
        : pathname === entry.to || pathname.startsWith(`${entry.to}/`)
    if (matches && (!match || entry.to.length > match.to.length)) {
      match = entry
    }
  }

  if (!match) {
    return undefined
  }
  return 'pageTitle' in match ? match.pageTitle : match.label
}

function Brand() {
  const { toggleSidebar } = useSidebar()

  return (
    <button
      type="button"
      onClick={toggleSidebar}
      className="flex cursor-pointer items-center gap-2.5 font-semibold tracking-tight text-foreground transition-colors hover:text-primary group-data-[collapsible=icon]:justify-start"
    >
      <span className="flex size-8 shrink-0 items-center justify-center bg-primary text-primary-foreground">
        <Rss className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="truncate text-sm">
        RSS Collector
      </span>
    </button>
  )
}

function NavLinks({
  pathname,
  resolvedPathname,
  isNavigating,
}: {
  pathname: string
  resolvedPathname?: string
  isNavigating: boolean
}) {
  const activePathname = resolvedPathname ?? pathname

  return (
    <>
      {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
        const isActive =
          to === '/' ? activePathname === '/' : activePathname.startsWith(to)
        const isPendingDestination =
          isNavigating &&
          (to === '/' ? pathname === '/' : pathname.startsWith(to))

        return (
          <SidebarMenuItem key={to}>
            <SidebarMenuButton
              asChild
              isActive={isActive}
              tooltip={label}
              aria-busy={isPendingDestination ? true : undefined}
              className="data-[active=true]:shadow-[inset_2px_0_0_var(--primary)]"
            >
              <Link to={to}>
                {isPendingDestination ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <Icon aria-hidden="true" />
                )}
                <span>{label}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        )
      })}
    </>
  )
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme()
  const navigate = useNavigate()
  const router = useRouter()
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

  const pageTitle = resolvePageTitle(resolvedPathname ?? pathname)
  const isLoginRoute = pathname === '/login'
  const isDashboardRoute = pathname === '/'
  const isTopicsRoute = pathname.startsWith('/topics')
  const isSimilarityRoute = pathname.startsWith('/similarity')
  const isFullHeightRoute = isDashboardRoute || isTopicsRoute || isSimilarityRoute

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

  // The login page owns its full-viewport chrome; no sidebar or workspace nav.
  if (isLoginRoute) {
    return <>{children}</>
  }

  return (
    <>
      <SidebarProvider
        defaultOpen={false}
        className={cn(isFullHeightRoute && 'lg:h-svh lg:overflow-hidden')}
      >
        <Sidebar collapsible="icon">
          <SidebarHeader>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  size="lg"
                  asChild
                  tooltip="RSS Collector"
                  className="group-data-[collapsible=icon]:overflow-visible"
                >
                  <Brand />
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarHeader>

          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupContent>
                <nav aria-label="Primary navigation">
                  <SidebarMenu>
                    <NavLinks
                      pathname={pathname}
                      resolvedPathname={resolvedPathname}
                      isNavigating={isNavigating}
                    />
                  </SidebarMenu>
                </nav>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>

          <SidebarRail />
        </Sidebar>

        <SidebarInset
          className={cn(isFullHeightRoute && 'lg:min-h-0')}
        >
          {/* NOTE: Top bar */}
          <header className="sticky top-0 z-40 flex h-12 items-center gap-2 border-b border-border bg-card px-4 sm:px-6">
            <SidebarTrigger />
            {isNavigating ? (
              <Loader2
                className="h-4 w-4 shrink-0 animate-spin text-muted-foreground"
                aria-hidden="true"
              />
            ) : pageTitle ? (
              <h1 className="truncate text-sm font-semibold tracking-tight">
                {pageTitle}
              </h1>
            ) : null}
            <div className="ml-auto flex items-center gap-2">
              <ThemeToggle className="size-8" />
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={handleLogout}
                disabled={isLoggingOut}
                aria-label="Logout"
                className="gap-1.5"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {isLoggingOut ? 'Logging out...' : 'Logout'}
                </span>
              </Button>
            </div>
          </header>

          <div
            className={cn(
              'mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 py-6 sm:px-6',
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
          </div>
        </SidebarInset>
      </SidebarProvider>

      <Toaster
        position="bottom-right"
        theme={theme}
        expand
        gap={8}
        offset={16}
        toastOptions={{
          classNames: {
            toast:
              '!flex !justify-end !bg-transparent !border-0 !shadow-none !p-0',
          },
        }}
      />
    </>
  )
}
