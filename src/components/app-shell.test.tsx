import '@testing-library/jest-dom/vitest'
import { useEffect } from 'react'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FeedFetchProgress } from '@/lib/fanout-fetch'
import { AppShell } from './app-shell'
import { BulkFetchProgressToast } from './bulk-fetch-progress-toast'
import { SaranBatchProvider, useSaranBatch } from './saran-batch-provider'
import { ThemeProvider } from './theme-provider'

interface MockRouterState {
  location: { pathname: string }
  resolvedLocation?: { pathname: string }
  status: 'idle' | 'pending'
  isLoading: boolean
}

let mockRouterState: MockRouterState = {
  location: { pathname: '/' },
  resolvedLocation: { pathname: '/' },
  status: 'idle',
  isLoading: false,
}
const mockNavigate = vi.fn()
const mockInvalidate = vi.fn()
const mockLogoutFn = vi.fn()

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    to,
    children,
    className,
    ...rest
  }: {
    to: string
    children: React.ReactNode
    className?: string
    'aria-busy'?: boolean
  }) => (
    <a href={to} className={className} {...rest}>
      {children}
    </a>
  ),
  useRouterState: ({
    select,
  }: {
    select: (state: MockRouterState) => unknown
  }) => select(mockRouterState),
  useNavigate: () => mockNavigate,
  useRouter: () => ({ invalidate: mockInvalidate }),
}))

vi.mock('@/server/auth', () => ({
  logoutFn: () => mockLogoutFn(),
}))

vi.mock('@/server/saran', () => ({
  generateArticleSaranFn: vi.fn(),
  listPendingSaranArticleIdsFn: vi.fn(),
}))

function DashboardToastHarness({
  items,
  isFetching,
}: {
  items: FeedFetchProgress[]
  isFetching: boolean
}) {
  const { startBatchGeneration } = useSaranBatch()

  useEffect(() => {
    const id = 'test-bulk-fetch-progress'
    toast.custom(
      () => (
        <BulkFetchProgressToast
          items={items}
          isFetching={isFetching}
          onDismiss={() => toast.dismiss(id)}
        />
      ),
      { id, duration: Infinity },
    )
    return () => {
      toast.dismiss(id)
    }
  }, [items, isFetching])

  return (
    <div>
      <button type="button" onClick={() => void startBatchGeneration()}>
        Start Batch
      </button>
    </div>
  )
}

function BatchTrigger() {
  const { startBatchGeneration } = useSaranBatch()
  return (
    <button type="button" onClick={() => void startBatchGeneration()}>
      Start Batch
    </button>
  )
}

type SaranBatchProviderProps = Omit<
  React.ComponentProps<typeof SaranBatchProvider>,
  'children'
>

function renderBatch(props: SaranBatchProviderProps) {
  return render(
    <ThemeProvider>
      <SaranBatchProvider pacingMs={0} {...props}>
        <AppShell>
          <BatchTrigger />
        </AppShell>
      </SaranBatchProvider>
    </ThemeProvider>,
  )
}

describe('ThemeProvider & AppShell', () => {
  beforeEach(() => {
    mockRouterState = {
      location: { pathname: '/' },
      resolvedLocation: { pathname: '/' },
      status: 'idle',
      isLoading: false,
    }
    mockNavigate.mockReset()
    mockInvalidate.mockReset()
    mockLogoutFn.mockReset()
    mockInvalidate.mockResolvedValue(undefined)
    mockNavigate.mockResolvedValue(undefined)
    mockLogoutFn.mockResolvedValue({ ok: true })
    window.localStorage.clear()
    document.documentElement.classList.remove('dark')
    window.innerWidth = 1024
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: (query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }),
    })
  })

  afterEach(async () => {
    const hadToasts = toast.getToasts().length > 0
    toast.dismiss()
    cleanup()
    if (hadToasts) {
      await new Promise((resolve) => setTimeout(resolve, 250))
    }
  })

  it('defaults to dark stone mode and toggles between dark and light', () => {
    render(
      <ThemeProvider>
        <AppShell>
          <div>Content</div>
        </AppShell>
      </ThemeProvider>,
    )

    expect(document.documentElement.classList.contains('dark')).toBe(true)

    const toggleButton = screen.getByRole('button', {
      name: /switch to light mode/i,
    })
    fireEvent.click(toggleButton)

    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(window.localStorage.getItem('rss-collector-theme')).toBe('light')

    const darkToggleButton = screen.getByRole('button', {
      name: /switch to dark mode/i,
    })
    fireEvent.click(darkToggleButton)

    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(window.localStorage.getItem('rss-collector-theme')).toBe('dark')
  })

  it('renders persistent navigation links to /, /feeds, /articles, /feed-history, /personas, /saran, /topics, /similarity, /sinta-authors, and /publications in order', () => {
    render(
      <ThemeProvider>
        <AppShell>
          <div>Dashboard body</div>
        </AppShell>
      </ThemeProvider>,
    )

    const nav = screen.getByRole('navigation', { name: /primary navigation/i })
    const links = within(nav).getAllByRole('link')
    expect(links.map((link) => link.textContent?.trim())).toEqual([
      'Dashboard',
      'Feeds',
      'Articles',
      'Feed History',
      'Personas',
      'Saran',
      'SINTA Authors',
      'Publications',
      'Topics',
      'Similarity',
    ])

    expect(screen.getByRole('link', { name: /dashboard/i })).toHaveAttribute(
      'href',
      '/',
    )
    expect(screen.getByRole('link', { name: /feeds/i })).toHaveAttribute(
      'href',
      '/feeds',
    )
    expect(screen.getByRole('link', { name: /articles/i })).toHaveAttribute(
      'href',
      '/articles',
    )
    expect(screen.getByRole('link', { name: /saran/i })).toHaveAttribute(
      'href',
      '/saran',
    )
    expect(screen.getByRole('link', { name: /topics/i })).toHaveAttribute(
      'href',
      '/topics',
    )
    expect(screen.getByRole('link', { name: /similarity/i })).toHaveAttribute(
      'href',
      '/similarity',
    )
    expect(
      screen.getByRole('link', { name: /feed history/i }),
    ).toHaveAttribute('href', '/feed-history')
    expect(screen.getByRole('link', { name: /personas/i })).toHaveAttribute(
      'href',
      '/personas',
    )
    expect(screen.getByRole('link', { name: /sinta authors/i })).toHaveAttribute(
      'href',
      '/sinta-authors',
    )
    expect(screen.getByRole('link', { name: /publications/i })).toHaveAttribute(
      'href',
      '/publications',
    )
  })

  it('shows the current page title in the top bar from the resolved route', () => {
    const { rerender } = render(
      <ThemeProvider>
        <AppShell>
          <div>Dashboard body</div>
        </AppShell>
      </ThemeProvider>,
    )

    expect(
      screen.getByRole('heading', { level: 1, name: 'Dashboard' }),
    ).toBeInTheDocument()

    // Pending navigation to /feeds: the title is replaced by a spinner.
    mockRouterState = {
      location: { pathname: '/feeds' },
      resolvedLocation: { pathname: '/' },
      status: 'pending',
      isLoading: true,
    }
    rerender(
      <ThemeProvider>
        <AppShell>
          <div>Dashboard body</div>
        </AppShell>
      </ThemeProvider>,
    )

    expect(
      screen.queryByRole('heading', { level: 1 }),
    ).not.toBeInTheDocument()

    // Settled on /feeds: the title follows the resolved route.
    mockRouterState = {
      location: { pathname: '/feeds' },
      resolvedLocation: { pathname: '/feeds' },
      status: 'idle',
      isLoading: false,
    }
    rerender(
      <ThemeProvider>
        <AppShell>
          <div>Feeds body</div>
        </AppShell>
      </ThemeProvider>,
    )

    expect(
      screen.getByRole('heading', { level: 1, name: 'Feeds' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { level: 1, name: 'Dashboard' }),
    ).not.toBeInTheDocument()
  })

  it('shows "Personas" in the top bar when settled on /personas', () => {
    mockRouterState = {
      location: { pathname: '/personas' },
      resolvedLocation: { pathname: '/personas' },
      status: 'idle',
      isLoading: false,
    }

    render(
      <ThemeProvider>
        <AppShell>
          <div>Personas body</div>
        </AppShell>
      </ThemeProvider>,
    )

    expect(
      screen.getByRole('heading', { level: 1, name: 'Personas' }),
    ).toBeInTheDocument()
  })

  it('starts with the desktop sidebar collapsed and expands on toggle', () => {
    render(
      <ThemeProvider>
        <AppShell>
          <div>Content</div>
        </AppShell>
      </ThemeProvider>,
    )

    const sidebar = document.querySelector('[data-slot="sidebar"]')
    expect(sidebar).toHaveAttribute('data-state', 'collapsed')

    fireEvent.click(document.querySelector('[data-slot="sidebar-trigger"]')!)

    expect(sidebar).toHaveAttribute('data-state', 'expanded')

    fireEvent.click(screen.getByRole('button', { name: /rss collector/i }))

    expect(sidebar).toHaveAttribute('data-state', 'collapsed')
  })

  it('opens the navigation sheet on mobile and hides workspace chrome on /login', () => {
    window.innerWidth = 500
    const { rerender } = render(
      <ThemeProvider>
        <AppShell>
          <div>Body</div>
        </AppShell>
      </ThemeProvider>,
    )

    // Mobile starts with the sidebar behind a sheet trigger.
    expect(
      screen.queryByRole('navigation', { name: /primary navigation/i }),
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /toggle sidebar/i }))

    expect(
      screen.getByRole('navigation', { name: /primary navigation/i }),
    ).toBeInTheDocument()

    mockRouterState = {
      location: { pathname: '/login' },
      resolvedLocation: { pathname: '/login' },
      status: 'idle',
      isLoading: false,
    }
    rerender(
      <ThemeProvider>
        <AppShell>
          <div>Login</div>
        </AppShell>
      </ThemeProvider>,
    )

    expect(
      screen.queryByRole('navigation', { name: /primary navigation/i }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /logout/i }),
    ).not.toBeInTheDocument()
  })

  it('calls logoutFn and redirects to /login when clicking Logout', async () => {
    render(
      <ThemeProvider>
        <AppShell>
          <div>Body</div>
        </AppShell>
      </ThemeProvider>,
    )

    const logoutButton = screen.getByRole('button', { name: /logout/i })
    fireEvent.click(logoutButton)

    await waitFor(() => {
      expect(mockLogoutFn).toHaveBeenCalled()
    })
    await waitFor(() => {
      expect(mockInvalidate).toHaveBeenCalled()
      expect(mockNavigate).toHaveBeenCalledWith({ to: '/login' })
    })
  })

  it('shows nav link spinner feedback and centered main spinner during pending navigation, then restores content when settled', () => {
    const { rerender } = render(
      <ThemeProvider>
        <AppShell>
          <div>Dashboard body</div>
        </AppShell>
      </ThemeProvider>,
    )

    // Idle state: children visible, no loading status, no busy nav links
    expect(screen.getByText('Dashboard body')).toBeInTheDocument()
    expect(
      screen.queryByRole('status', { name: /loading page/i }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /feeds/i }),
    ).not.toHaveAttribute('aria-busy')

    // Pending navigation to /feeds
    mockRouterState = {
      location: { pathname: '/feeds' },
      resolvedLocation: { pathname: '/' },
      status: 'pending',
      isLoading: true,
    }
    rerender(
      <ThemeProvider>
        <AppShell>
          <div>Dashboard body</div>
        </AppShell>
      </ThemeProvider>,
    )

    expect(screen.queryByText('Dashboard body')).not.toBeInTheDocument()
    const loadingStatus = screen.getByRole('status', { name: /loading page/i })
    expect(loadingStatus).toBeInTheDocument()
    expect(loadingStatus.querySelector('svg')).toHaveClass('animate-spin')

    // The sidebar nav reflects the pending destination
    const feedsLinks = screen.getAllByRole('link', { name: /feeds/i })
    expect(feedsLinks).toHaveLength(1)
    for (const link of feedsLinks) {
      expect(link).toHaveAttribute('aria-busy', 'true')
      expect(link.querySelector('svg')).toHaveClass('animate-spin')
    }

    const dashboardLinks = screen.getAllByRole('link', { name: /dashboard/i })
    for (const link of dashboardLinks) {
      expect(link).not.toHaveAttribute('aria-busy')
      expect(link.querySelector('svg')).not.toHaveClass('animate-spin')
    }

    // Settled on /feeds
    mockRouterState = {
      location: { pathname: '/feeds' },
      resolvedLocation: { pathname: '/feeds' },
      status: 'idle',
      isLoading: false,
    }
    rerender(
      <ThemeProvider>
        <AppShell>
          <div>Feeds body</div>
        </AppShell>
      </ThemeProvider>,
    )

    expect(
      screen.queryByRole('status', { name: /loading page/i }),
    ).not.toBeInTheDocument()
    expect(screen.getByText('Feeds body')).toBeInTheDocument()
    for (const link of screen.getAllByRole('link', { name: /feeds/i })) {
      expect(link).not.toHaveAttribute('aria-busy')
      expect(link.querySelector('svg')).not.toHaveClass('animate-spin')
    }
  })

  it('keeps Saran batch progress toast visible in bottom-right across route navigation until dismissed', async () => {
    let resolveFirst!: (value: {
      articleId: number
      status: 'completed'
      error: null
      processedAt: Date
      saran: []
    }) => void
    let resolveSecond!: (value: {
      articleId: number
      status: 'no_problem'
      error: null
      processedAt: Date
      saran: []
    }) => void

    const listPendingArticleIds = vi.fn().mockResolvedValue([101, 102])
    const generateArticleSaran = vi.fn().mockImplementation((id: number) => {
      if (id === 101) {
        return new Promise((resolve) => {
          resolveFirst = resolve
        })
      }
      return new Promise((resolve) => {
        resolveSecond = resolve
      })
    })

    function BatchTrigger() {
      const { startBatchGeneration, isRunning } = useSaranBatch()
      return (
        <button
          type="button"
          disabled={isRunning}
          onClick={() => void startBatchGeneration()}
        >
          Start Batch
        </button>
      )
    }

    const { rerender } = render(
      <ThemeProvider>
        <SaranBatchProvider
          pacingMs={0}
          listPendingArticleIds={listPendingArticleIds}
          generateArticleSaran={generateArticleSaran}
        >
          <AppShell>
            <BatchTrigger />
          </AppShell>
        </SaranBatchProvider>
      </ThemeProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: /start batch/i }))

    const toastEl = await screen.findByRole('region', {
      name: /saran batch progress/i,
    })
    const toaster = toastEl.closest('[data-sonner-toaster]')
    expect(toaster).not.toBeNull()
    expect(toaster).toHaveAttribute('data-y-position', 'bottom')
    expect(toaster).toHaveAttribute('data-x-position', 'right')
    expect(toastEl).toHaveTextContent(/0\s*\/\s*2/)

    // Navigate to /feeds (pending state) while batch is running
    mockRouterState = {
      location: { pathname: '/feeds' },
      resolvedLocation: { pathname: '/articles' },
      status: 'pending',
      isLoading: true,
    }
    rerender(
      <ThemeProvider>
        <SaranBatchProvider
          pacingMs={0}
          listPendingArticleIds={listPendingArticleIds}
          generateArticleSaran={generateArticleSaran}
        >
          <AppShell>
            <div>Feeds body</div>
          </AppShell>
        </SaranBatchProvider>
      </ThemeProvider>,
    )

    expect(
      screen.getByRole('region', { name: /saran batch progress/i }),
    ).toBeInTheDocument()

    // Complete first article while on /feeds
    resolveFirst({
      articleId: 101,
      status: 'completed',
      error: null,
      processedAt: new Date('2026-12-02T00:00:00.000Z'),
      saran: [],
    })

    await waitFor(() => {
      expect(
        screen.getByRole('region', { name: /saran batch progress/i }),
      ).toHaveTextContent(/1\s*\/\s*2/)
    })

    // Settle on /feed-history and complete second article
    mockRouterState = {
      location: { pathname: '/feed-history' },
      resolvedLocation: { pathname: '/feed-history' },
      status: 'idle',
      isLoading: false,
    }
    rerender(
      <ThemeProvider>
        <SaranBatchProvider
          pacingMs={0}
          listPendingArticleIds={listPendingArticleIds}
          generateArticleSaran={generateArticleSaran}
        >
          <AppShell>
            <div>Feed History body</div>
          </AppShell>
        </SaranBatchProvider>
      </ThemeProvider>,
    )

    resolveSecond({
      articleId: 102,
      status: 'no_problem',
      error: null,
      processedAt: new Date('2026-12-02T00:00:00.000Z'),
      saran: [],
    })

    await waitFor(() => {
      const region = screen.getByRole('region', {
        name: /saran batch progress/i,
      })
      expect(region).toHaveTextContent(/2\s*\/\s*2/)
      expect(region).toHaveTextContent(/1 completed/i)
      expect(region).toHaveTextContent(/1 no_problem/i)
    })

    // Remains visible after completion until Dismiss is clicked
    const dismissButton = screen.getByRole('button', { name: /dismiss/i })
    fireEvent.click(dismissButton)
    await waitFor(() => {
      expect(
        screen.queryByRole('region', { name: /saran batch progress/i }),
      ).not.toBeInTheDocument()
    })
  })

  it('keeps Saran batch progress toast visible after 429 rate-limit pause until dismissed', async () => {
    const listPendingArticleIds = vi.fn().mockResolvedValue([201, 202])
    const generateArticleSaran = vi
      .fn()
      .mockRejectedValue(new Error('429 RESOURCE_EXHAUSTED: Quota exceeded'))

    function BatchTrigger() {
      const { startBatchGeneration } = useSaranBatch()
      return (
        <button type="button" onClick={() => void startBatchGeneration()}>
          Start Batch
        </button>
      )
    }

    render(
      <ThemeProvider>
        <SaranBatchProvider
          pacingMs={0}
          listPendingArticleIds={listPendingArticleIds}
          generateArticleSaran={generateArticleSaran}
        >
          <AppShell>
            <BatchTrigger />
          </AppShell>
        </SaranBatchProvider>
      </ThemeProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: /start batch/i }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/429|rate limit/i)
    expect(
      screen.getByRole('region', { name: /saran batch progress/i }),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /dismiss/i }))
    await waitFor(() => {
      expect(
        screen.queryByRole('region', { name: /saran batch progress/i }),
      ).not.toBeInTheDocument()
    })
  })

  it('shows Stop while running, finishes in-flight Article cleanly on Stop, skips remaining, and enables Dismiss', async () => {
    const listPendingArticleIds = vi.fn().mockResolvedValue([301, 302, 303])

    let resolveFirst!: (value: {
      articleId: number
      status: 'completed'
      error: null
      processedAt: Date
      saran: never[]
    }) => void
    const generateArticleSaran = vi.fn((articleId: number) => {
      if (articleId === 301) {
        return new Promise<{
          articleId: number
          status: 'completed'
          error: null
          processedAt: Date
          saran: never[]
        }>((resolve) => {
          resolveFirst = resolve
        })
      }
      return Promise.resolve({
        articleId,
        status: 'completed' as const,
        error: null,
        processedAt: new Date('2026-12-02T00:00:00.000Z'),
        saran: [],
      })
    })

    function BatchTrigger() {
      const { startBatchGeneration } = useSaranBatch()
      return (
        <button type="button" onClick={() => void startBatchGeneration()}>
          Start Batch
        </button>
      )
    }

    render(
      <ThemeProvider>
        <SaranBatchProvider
          pacingMs={0}
          listPendingArticleIds={listPendingArticleIds}
          generateArticleSaran={generateArticleSaran}
        >
          <AppShell>
            <BatchTrigger />
          </AppShell>
        </SaranBatchProvider>
      </ThemeProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: /start batch/i }))

    const toast = await screen.findByRole('region', {
      name: /saran batch progress/i,
    })
    const stopButton = screen.getByRole('button', { name: /stop/i })
    expect(stopButton).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /dismiss/i }),
    ).not.toBeInTheDocument()

    // Click Stop while article 301 is still in-flight
    fireEvent.click(stopButton)

    // Finish in-flight article 301
    resolveFirst({
      articleId: 301,
      status: 'completed',
      error: null,
      processedAt: new Date('2026-12-02T00:00:00.000Z'),
      saran: [],
    })

    await waitFor(() => {
      expect(toast).toHaveTextContent(/stopped/i)
      expect(toast).toHaveTextContent(/1\s*\/\s*3/)
      expect(toast).toHaveTextContent(/1 completed/i)
      expect(
        screen.getByRole('button', { name: /dismiss/i }),
      ).toBeInTheDocument()
    })

    expect(generateArticleSaran).toHaveBeenCalledTimes(1)
    expect(generateArticleSaran).toHaveBeenCalledWith(301)
    expect(
      screen.queryByRole('button', { name: /stop/i }),
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /dismiss/i }))
    await waitFor(() => {
      expect(
        screen.queryByRole('region', { name: /saran batch progress/i }),
      ).not.toBeInTheDocument()
    })
  })

  it('cancels the pacing delay immediately when Stop is clicked on the floating toast', async () => {
    vi.useFakeTimers()
    try {
      const listPendingArticleIds = vi.fn().mockResolvedValue([401, 402])
      const generateArticleSaran = vi.fn(async (articleId: number) => ({
        articleId,
        status: 'completed' as const,
        error: null,
        processedAt: new Date('2026-12-02T00:00:00.000Z'),
        saran: [],
      }))

      function BatchTrigger() {
        const { startBatchGeneration } = useSaranBatch()
        return (
          <button type="button" onClick={() => void startBatchGeneration()}>
            Start Batch
          </button>
        )
      }

      render(
        <ThemeProvider>
          <SaranBatchProvider
            pacingMs={4300}
            listPendingArticleIds={listPendingArticleIds}
            generateArticleSaran={generateArticleSaran}
          >
            <AppShell>
              <BatchTrigger />
            </AppShell>
          </SaranBatchProvider>
        </ThemeProvider>,
      )

      fireEvent.click(screen.getByRole('button', { name: /start batch/i }))

      // Flush microtasks so listPendingArticleIds + article 401 resolve and runner enters 4.3s sleep
      await vi.waitFor(() => {
        expect(generateArticleSaran).toHaveBeenCalledTimes(1)
      })

      const stopButton = screen.getByRole('button', { name: /stop/i })
      fireEvent.click(stopButton)

      // Without advancing the 4.3s timer, toast should transition to stopped & show Dismiss
      await vi.waitFor(() => {
        const toast = screen.getByRole('region', {
          name: /saran batch progress/i,
        })
        expect(toast).toHaveTextContent(/stopped/i)
        expect(toast).toHaveTextContent(/1\s*\/\s*2/)
        expect(
          screen.getByRole('button', { name: /dismiss/i }),
        ).toBeInTheDocument()
      })

      expect(generateArticleSaran).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('persists minimized and expanded toast state across route navigation', async () => {
    let resolveFirst!: (value: {
      articleId: number
      status: 'completed'
      error: null
      processedAt: Date
      saran: []
    }) => void
    let resolveSecond!: (value: {
      articleId: number
      status: 'no_problem'
      error: null
      processedAt: Date
      saran: []
    }) => void

    const listPendingArticleIds = vi.fn().mockResolvedValue([301, 302])
    const generateArticleSaran = vi.fn().mockImplementation((id: number) => {
      if (id === 301) {
        return new Promise((resolve) => {
          resolveFirst = resolve
        })
      }
      return new Promise((resolve) => {
        resolveSecond = resolve
      })
    })

    function BatchTrigger() {
      const { startBatchGeneration } = useSaranBatch()
      return (
        <button type="button" onClick={() => void startBatchGeneration()}>
          Start Batch
        </button>
      )
    }

    const { rerender } = render(
      <ThemeProvider>
        <SaranBatchProvider
          pacingMs={0}
          listPendingArticleIds={listPendingArticleIds}
          generateArticleSaran={generateArticleSaran}
        >
          <AppShell>
            <BatchTrigger />
          </AppShell>
        </SaranBatchProvider>
      </ThemeProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: /start batch/i }))

    const toast = await screen.findByRole('region', {
      name: /saran batch progress/i,
    })
    expect(toast).toHaveClass('w-[min(24rem,calc(100vw-2rem))]')

    // Minimize while on /articles
    fireEvent.click(screen.getByRole('button', { name: /minimize/i }))
    await waitFor(() => {
      const pill = screen.getByRole('region', { name: /saran batch progress/i })
      expect(pill).toHaveTextContent('Saran: 0 / 2')
      expect(pill).toHaveClass('w-auto')
      expect(pill).not.toHaveClass('w-[min(24rem,calc(100vw-2rem))]')
    })

    // Navigate to /feeds — stays minimized
    mockRouterState = {
      location: { pathname: '/feeds' },
      resolvedLocation: { pathname: '/feeds' },
      status: 'idle',
      isLoading: false,
    }
    rerender(
      <ThemeProvider>
        <SaranBatchProvider
          pacingMs={0}
          listPendingArticleIds={listPendingArticleIds}
          generateArticleSaran={generateArticleSaran}
        >
          <AppShell>
            <div>Feeds body</div>
          </AppShell>
        </SaranBatchProvider>
      </ThemeProvider>,
    )

    expect(
      screen.getByRole('region', { name: /saran batch progress/i }),
    ).toHaveTextContent('Saran: 0 / 2')
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()

    // Progress updates in minimized pill
    resolveFirst({
      articleId: 301,
      status: 'completed',
      error: null,
      processedAt: new Date('2026-12-02T00:00:00.000Z'),
      saran: [],
    })

    await waitFor(() => {
      expect(
        screen.getByRole('region', { name: /saran batch progress/i }),
      ).toHaveTextContent('Saran: 1 / 2')
    })

    // Expand while on /feeds, then navigate to /feed-history — stays expanded
    fireEvent.click(screen.getByRole('button', { name: /expand/i }))
    expect(await screen.findByText('1 / 2')).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toBeInTheDocument()

    mockRouterState = {
      location: { pathname: '/feed-history' },
      resolvedLocation: { pathname: '/feed-history' },
      status: 'idle',
      isLoading: false,
    }
    rerender(
      <ThemeProvider>
        <SaranBatchProvider
          pacingMs={0}
          listPendingArticleIds={listPendingArticleIds}
          generateArticleSaran={generateArticleSaran}
        >
          <AppShell>
            <div>History body</div>
          </AppShell>
        </SaranBatchProvider>
      </ThemeProvider>,
    )

    expect(screen.getByText('1 / 2')).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toBeInTheDocument()

    resolveSecond({
      articleId: 302,
      status: 'no_problem',
      error: null,
      processedAt: new Date('2026-12-02T00:00:00.000Z'),
      saran: [],
    })

    await waitFor(() => {
      expect(screen.getByText('2 / 2')).toBeInTheDocument()
    })
  })

  it('locks desktop viewport height only on the Dashboard route and keeps normal scrolling on other routes', () => {
    const { rerender } = render(
      <ThemeProvider>
        <AppShell>
          <div>Dashboard body</div>
        </AppShell>
      </ThemeProvider>,
    )

    const mainOnDashboard = screen.getByRole('main')
    const providerOnDashboard = mainOnDashboard.parentElement
    expect(providerOnDashboard).toHaveClass(
      'min-h-svh',
      'lg:h-svh',
      'lg:overflow-hidden',
    )
    expect(mainOnDashboard).toHaveClass('lg:min-h-0')

    for (const pathname of ['/feeds', '/articles', '/feed-history']) {
      mockRouterState = {
        location: { pathname },
        resolvedLocation: { pathname },
        status: 'idle',
        isLoading: false,
      }
      rerender(
        <ThemeProvider>
          <AppShell>
            <div>{pathname} body</div>
          </AppShell>
        </ThemeProvider>,
      )

      const main = screen.getByRole('main')
      const provider = main.parentElement
      expect(provider).toHaveClass('min-h-svh')
      expect(provider).not.toHaveClass('lg:h-svh')
      expect(provider).not.toHaveClass('lg:overflow-hidden')
      expect(main).not.toHaveClass('lg:min-h-0')
    }

    // /login renders outside the workspace shell entirely
    mockRouterState = {
      location: { pathname: '/login' },
      resolvedLocation: { pathname: '/login' },
      status: 'idle',
      isLoading: false,
    }
    rerender(
      <ThemeProvider>
        <AppShell>
          <div>Login body</div>
        </AppShell>
      </ThemeProvider>,
    )
    expect(screen.queryByRole('main')).not.toBeInTheDocument()
    expect(screen.getByText('Login body')).toBeInTheDocument()
  })

  it('stacks Bulk Fetch Progress and Saran batch progress toasts vertically in a shared bottom-right container without overlap', async () => {
    const listPendingArticleIds = vi.fn().mockResolvedValue([501, 502])
    const generateArticleSaran = vi.fn().mockImplementation(
      () =>
        new Promise(() => {
          // Keep batch running
        }),
    )

    render(
      <ThemeProvider>
        <SaranBatchProvider
          pacingMs={0}
          listPendingArticleIds={listPendingArticleIds}
          generateArticleSaran={generateArticleSaran}
        >
          <AppShell>
            <DashboardToastHarness
              items={[
                {
                  feedId: 1,
                  feedTitle: 'Feed One',
                  status: 'succeeded',
                  addedCount: 2,
                  skippedCount: 1,
                  errorMessage: null,
                  lastFetchedAt: null,
                },
                {
                  feedId: 2,
                  feedTitle: 'Feed Two',
                  status: 'fetching',
                  addedCount: 0,
                  skippedCount: 0,
                  errorMessage: null,
                  lastFetchedAt: null,
                },
              ]}
              isFetching={true}
            />
          </AppShell>
        </SaranBatchProvider>
      </ThemeProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: /start batch/i }))

    const saranToast = await screen.findByRole('region', {
      name: /saran batch progress/i,
    })
    const bulkToast = await screen.findByRole('region', {
      name: /bulk fetch progress/i,
    })

    const saranContainer = saranToast.closest('[data-sonner-toaster]')
    const bulkContainer = bulkToast.closest('[data-sonner-toaster]')
    expect(saranContainer).not.toBeNull()
    expect(bulkContainer).toBe(saranContainer)
    expect(saranToast).not.toHaveClass('fixed')
    expect(bulkToast).not.toHaveClass('fixed')
  })

  it('updates the shared toast stack independently when minimizing, expanding, or dismissing either toast', async () => {
    const listPendingArticleIds = vi.fn().mockResolvedValue([601, 602])
    let resolveFirst!: (value: {
      articleId: number
      status: 'completed'
      error: null
      processedAt: Date
      saran: []
    }) => void
    const generateArticleSaran = vi.fn(
      () =>
        new Promise<{
          articleId: number
          status: 'completed'
          error: null
          processedAt: Date
          saran: []
        }>((resolve) => {
          resolveFirst = resolve
        }),
    )

    render(
      <ThemeProvider>
        <SaranBatchProvider
          pacingMs={0}
          listPendingArticleIds={listPendingArticleIds}
          generateArticleSaran={generateArticleSaran}
        >
          <AppShell>
            <DashboardToastHarness
              items={[
                {
                  feedId: 1,
                  feedTitle: 'Feed One',
                  status: 'succeeded',
                  addedCount: 2,
                  skippedCount: 1,
                  errorMessage: null,
                  lastFetchedAt: null,
                },
                {
                  feedId: 2,
                  feedTitle: 'Feed Two',
                  status: 'succeeded',
                  addedCount: 0,
                  skippedCount: 3,
                  errorMessage: null,
                  lastFetchedAt: null,
                },
              ]}
              isFetching={false}
            />
          </AppShell>
        </SaranBatchProvider>
      </ThemeProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: /start batch/i }))

    const saranToast = await screen.findByRole('region', {
      name: /saran batch progress/i,
    })
    const bulkToast = await screen.findByRole('region', {
      name: /bulk fetch progress/i,
    })

    // Minimize Bulk Fetch Progress; Saran stays expanded
    fireEvent.click(within(bulkToast).getByRole('button', { name: /minimize/i }))
    const minimizedBulk = screen.getByRole('region', {
      name: /bulk fetch progress/i,
    })
    expect(minimizedBulk).toHaveTextContent('Fetch: 2 / 2')
    expect(minimizedBulk).toHaveClass('w-auto')
    expect(within(saranToast).getByRole('progressbar')).toBeInTheDocument()

    // Minimize Saran; Bulk Fetch stays minimized
    fireEvent.click(
      within(saranToast).getByRole('button', { name: /minimize/i }),
    )
    await waitFor(() => {
      const minimizedSaran = screen.getByRole('region', {
        name: /saran batch progress/i,
      })
      expect(minimizedSaran).toHaveTextContent('Saran: 0 / 2')
      expect(minimizedSaran).toHaveClass('w-auto')
    })
    expect(
      screen.getByRole('region', { name: /bulk fetch progress/i }),
    ).toHaveTextContent('Fetch: 2 / 2')

    // Expand Bulk Fetch Progress; Saran stays minimized
    fireEvent.click(
      within(minimizedBulk).getByRole('button', { name: /expand/i }),
    )
    const expandedBulk = screen.getByRole('region', {
      name: /bulk fetch progress/i,
    })
    expect(within(expandedBulk).getByRole('list')).toBeInTheDocument()
    expect(
      screen.getByRole('region', { name: /saran batch progress/i }),
    ).toHaveTextContent('Saran: 0 / 2')

    // Dismiss Bulk Fetch Progress; Saran remains cleanly in the shared Sonner toaster
    fireEvent.click(
      within(expandedBulk).getByRole('button', { name: /dismiss/i }),
    )
    await waitFor(() => {
      expect(
        screen.queryByRole('region', { name: /bulk fetch progress/i }),
      ).not.toBeInTheDocument()
    })
    const remainingSaran = screen.getByRole('region', {
      name: /saran batch progress/i,
    })
    expect(remainingSaran.closest('[data-sonner-toaster]')).not.toBeNull()

    // Expand Saran, complete it, and dismiss it
    fireEvent.click(
      within(remainingSaran).getByRole('button', { name: /expand/i }),
    )
    await waitFor(() => {
      expect(
        screen.getByRole('region', { name: /saran batch progress/i }),
      ).toHaveClass('w-[min(24rem,calc(100vw-2rem))]')
    })

    // Stop Saran so it becomes dismissible cleanly
    fireEvent.click(screen.getByRole('button', { name: /stop/i }))
    resolveFirst({
      articleId: 601,
      status: 'completed',
      error: null,
      processedAt: new Date('2026-12-02T00:00:00.000Z'),
      saran: [],
    })

    const dismissSaran = await screen.findByRole('button', { name: /dismiss/i })
    fireEvent.click(dismissSaran)
    await waitFor(() => {
      expect(
        screen.queryByRole('region', { name: /saran batch progress/i }),
      ).not.toBeInTheDocument()
    })
  })

  it('retries a 503-failing pending Article after the batch drains and shows full counts', async () => {
    const listPendingArticleIds = vi.fn().mockResolvedValue([701])
    const generateArticleSaran = vi
      .fn()
      .mockRejectedValueOnce(new Error('503 UNAVAILABLE: model overloaded'))
      .mockResolvedValueOnce({
        articleId: 701,
        status: 'completed',
        error: null,
        processedAt: new Date('2026-12-02T00:00:00.000Z'),
        saran: [],
      })

    renderBatch({ listPendingArticleIds, generateArticleSaran })

    fireEvent.click(screen.getByRole('button', { name: /start batch/i }))

    await waitFor(() => {
      const toast = screen.getByRole('region', {
        name: /saran batch progress/i,
      })
      expect(toast).toHaveTextContent(/1\s*\/\s*1/)
      expect(toast).toHaveTextContent(/1 completed/i)
      expect(toast).toHaveTextContent(/0 error/i)
    })

    expect(listPendingArticleIds).toHaveBeenCalledTimes(2)
    expect(generateArticleSaran).toHaveBeenCalledTimes(2)
    expect(generateArticleSaran).toHaveBeenNthCalledWith(1, 701)
    expect(generateArticleSaran).toHaveBeenNthCalledWith(2, 701)
  })

  it('counts an Article that exhausts its retry in the error segment while the pending list is unchanged', async () => {
    const listPendingArticleIds = vi.fn().mockResolvedValue([801])
    const generateArticleSaran = vi
      .fn()
      .mockRejectedValue(new Error('503 UNAVAILABLE: model overloaded'))

    renderBatch({ listPendingArticleIds, generateArticleSaran })

    fireEvent.click(screen.getByRole('button', { name: /start batch/i }))

    await waitFor(() => {
      const toast = screen.getByRole('region', {
        name: /saran batch progress/i,
      })
      expect(toast).toHaveTextContent(/1\s*\/\s*1/)
      expect(toast).toHaveTextContent(/0 completed/i)
      expect(toast).toHaveTextContent(/1 error/i)
    })

    expect(listPendingArticleIds).toHaveBeenCalledTimes(2)
    expect(generateArticleSaran).toHaveBeenCalledTimes(2)
  })
})
