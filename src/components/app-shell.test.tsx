import '@testing-library/jest-dom/vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppShell } from './app-shell'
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
  })

  afterEach(() => {
    cleanup()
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

  it('renders persistent navigation links to /, /feeds, /articles, and /history', () => {
    render(
      <ThemeProvider>
        <AppShell>
          <div>Dashboard body</div>
        </AppShell>
      </ThemeProvider>,
    )

    const nav = screen.getByRole('navigation', { name: /primary navigation/i })
    expect(nav).toHaveTextContent('Dashboard')
    expect(nav).toHaveTextContent('Feeds')
    expect(nav).toHaveTextContent('Articles')
    expect(nav).toHaveTextContent('History')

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
    expect(screen.getByRole('link', { name: /history/i })).toHaveAttribute(
      'href',
      '/history',
    )
  })

  it('supports mobile menu toggle and hides workspace nav on /login', () => {
    const { rerender } = render(
      <ThemeProvider>
        <AppShell>
          <div>Body</div>
        </AppShell>
      </ThemeProvider>,
    )

    const menuButton = screen.getByRole('button', { name: /open menu/i })
    fireEvent.click(menuButton)

    expect(
      screen.getByRole('navigation', { name: /mobile navigation/i }),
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

    // Open mobile menu to verify both desktop and mobile nav links reflect pending state
    fireEvent.click(screen.getByRole('button', { name: /open menu/i }))

    const feedsLinks = screen.getAllByRole('link', { name: /feeds/i })
    expect(feedsLinks).toHaveLength(2)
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
})
