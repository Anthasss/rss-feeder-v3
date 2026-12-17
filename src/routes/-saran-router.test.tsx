import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ListSaranResult } from '@/server/saran-core'

const mockListSaranFn = vi.fn()
const mockListFeedsFn = vi.fn()
const mockListPersonasFn = vi.fn()

vi.mock('@/server/feeds', () => ({
  listFeedsFn: () => mockListFeedsFn(),
}))

vi.mock('@/server/saran', () => ({
  listSaranFn: (opts?: { data?: unknown }) => mockListSaranFn(opts?.data),
  listSaranPersonasFn: () => mockListPersonasFn(),
}))

import { Route } from './saran'

function makeResult(scope: 'generated' | 'manual'): ListSaranResult {
  return {
    scope,
    items: [],
    totalCount: 0,
    page: 1,
    pageSize: 25,
    totalPages: 0,
  }
}

function createTestRouter(initialEntry: string) {
  const rootRoute = createRootRoute({ component: () => <Outlet /> })
  const saranRoute = createRoute({
    ...Route.options,
    path: '/saran',
    getParentRoute: () => rootRoute,
  } as Parameters<typeof createRoute>[0])

  return createRouter({
    routeTree: rootRoute.addChildren([saranRoute]),
    history: createMemoryHistory({ initialEntries: [initialEntry] }),
  })
}

describe('Saran route scope URL state', () => {
  beforeEach(() => {
    mockListSaranFn.mockReset()
    mockListFeedsFn.mockReset()
    mockListPersonasFn.mockReset()
    mockListSaranFn.mockImplementation(
      (data?: { scope?: 'generated' | 'manual' }) =>
        Promise.resolve(
          makeResult(data?.scope === 'manual' ? 'manual' : 'generated'),
        ),
    )
    mockListFeedsFn.mockResolvedValue([])
    mockListPersonasFn.mockResolvedValue([])
  })

  afterEach(() => {
    cleanup()
  })

  it('writes the scope toggle to the URL and restores the previous scope on back', async () => {
    const router = createTestRouter('/saran')
    render(<RouterProvider router={router} />)

    expect(
      await screen.findByRole('button', { name: /^generated$/i }),
    ).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(screen.getByRole('button', { name: /^manual$/i }))

    await waitFor(() => {
      expect(router.state.location.search).toEqual({ scope: 'manual' })
    })
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /^manual$/i })).toHaveAttribute(
        'aria-pressed',
        'true',
      )
    })

    router.history.back()

    await waitFor(() => {
      expect(router.state.location.search).toEqual({})
    })
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /^generated$/i }),
      ).toHaveAttribute('aria-pressed', 'true')
    })
  })

  it('restores the manual scope after refreshing the manual URL', async () => {
    const firstRouter = createTestRouter('/saran')
    const { unmount } = render(<RouterProvider router={firstRouter} />)

    fireEvent.click(await screen.findByRole('button', { name: /^manual$/i }))
    await waitFor(() => {
      expect(firstRouter.state.location.href).toContain('scope=manual')
    })
    const href = firstRouter.state.location.href
    unmount()

    mockListFeedsFn.mockClear()
    mockListPersonasFn.mockClear()

    const refreshedRouter = createTestRouter(href)
    render(<RouterProvider router={refreshedRouter} />)

    expect(
      await screen.findByRole('button', { name: /^manual$/i }),
    ).toHaveAttribute('aria-pressed', 'true')
    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenCalledWith({
        scope: 'manual',
        page: 1,
      })
    })
  })

  it('does not load Feed or Persona options in the manual scope', async () => {
    const router = createTestRouter('/saran?scope=manual')
    render(<RouterProvider router={router} />)

    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenCalledWith({
        scope: 'manual',
        page: 1,
      })
    })
    expect(mockListFeedsFn).not.toHaveBeenCalled()
    expect(mockListPersonasFn).not.toHaveBeenCalled()
  })
})
