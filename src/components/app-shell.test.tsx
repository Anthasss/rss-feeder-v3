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

let mockPathname = '/'
const mockNavigate = vi.fn()
const mockInvalidate = vi.fn()
const mockLogoutFn = vi.fn()

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    to,
    children,
    className,
  }: {
    to: string
    children: React.ReactNode
    className?: string
  }) => (
    <a href={to} className={className}>
      {children}
    </a>
  ),
  useRouterState: ({
    select,
  }: {
    select: (state: { location: { pathname: string } }) => string
  }) => select({ location: { pathname: mockPathname } }),
  useNavigate: () => mockNavigate,
  useRouter: () => ({ invalidate: mockInvalidate }),
}))

vi.mock('@/server/auth', () => ({
  logoutFn: () => mockLogoutFn(),
}))

describe('ThemeProvider & AppShell', () => {
  beforeEach(() => {
    mockPathname = '/'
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

    mockPathname = '/login'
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
})
