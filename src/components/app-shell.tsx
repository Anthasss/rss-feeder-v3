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
  Newspaper,
  Rss,
  ScanSearch,
  Sparkles,
  Tags,
  Users,
} from 'lucide-react'
import { Toaster } from 'sonner'
import { ThemeToggle } from '@/components/theme-toggle'
import { Button } from '@/components/ui/button'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from '@/components/ui/sidebar'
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

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      to="/"
      className="flex items-center gap-2.5 font-semibold tracking-tight text-foreground transition-colors hover:text-primary"
    >
      <span className="flex h-7 w-7 shrink-0 items-center justify-center bg-primary text-primary-foreground group-data-[collapsible=icon]:h-4 group-data-[collapsible=icon]:w-4">
        <Rss
          className="h-4 w-4 group-data-[collapsible=icon]:h-3 group-data-[collapsible=icon]:w-3"
          aria-hidden="true"
        />
      </span>
      <span
        className={cn(
          'text-sm',
          compact && 'md:hidden',
          !compact && 'group-data-[collapsible=icon]:hidden',
        )}
      >
        RSS Collector
      </span>
    </Link>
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
                  className="group-data-[collapsible=icon]:justify-center"
                >
                  <Brand />
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarHeader>

          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>Workspace</SidebarGroupLabel>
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

          <SidebarFooter>
            <div className="flex flex-col gap-2 group-data-[collapsible=icon]:items-center">
              <ThemeToggle className="group-data-[collapsible=icon]:size-8" />
              <Button
                type="button"
                variant="destructive"
                onClick={handleLogout}
                disabled={isLoggingOut}
                aria-label="Logout"
                className="w-full justify-start gap-1.5 group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
              >
                <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="group-data-[collapsible=icon]:hidden">
                  {isLoggingOut ? 'Logging out...' : 'Logout'}
                </span>
              </Button>
            </div>
          </SidebarFooter>

          <SidebarRail />
        </Sidebar>

        <SidebarInset
          className={cn(isFullHeightRoute && 'lg:min-h-0')}
        >
          <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b border-border bg-card px-4 md:hidden">
            <SidebarTrigger />
            <Brand compact />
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
