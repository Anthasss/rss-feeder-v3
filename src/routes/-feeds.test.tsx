import '@testing-library/jest-dom/vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Feed } from '@/db/schema'
import type { CollectFeedResult } from '@/server/collect-core'

const mockListFeedsFn = vi.fn()
const mockCreateFeedFn = vi.fn()
const mockUpdateFeedFn = vi.fn()
const mockToggleFeedActiveFn = vi.fn()
const mockDeleteFeedFn = vi.fn()
const mockCollectFeedFn = vi.fn()
const mockShowErrorToast = vi.fn()

vi.mock('@/components/error-toast', () => ({
  showErrorToast: (message: string, options?: unknown) =>
    mockShowErrorToast(message, options),
}))

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (opts: Record<string, unknown>) => opts,
}))

vi.mock('@/server/feeds', () => ({
  listFeedsFn: () => mockListFeedsFn(),
  createFeedFn: (args: unknown) => mockCreateFeedFn(args),
  updateFeedFn: (args: unknown) => mockUpdateFeedFn(args),
  toggleFeedActiveFn: (args: unknown) => mockToggleFeedActiveFn(args),
  deleteFeedFn: (args: unknown) => mockDeleteFeedFn(args),
}))

vi.mock('@/server/collect', () => ({
  collectFeedFn: (args: unknown) => mockCollectFeedFn(args),
}))

import { FeedsPage } from './feeds'

function makeFeed(overrides: Partial<Feed> = {}): Feed {
  return {
    id: 1,
    url: 'https://example.com/feed.xml',
    title: 'Example Tech Blog',
    description: 'Engineering updates',
    siteUrl: 'https://example.com',
    isActive: true,
    lastFetchedAt: new Date('2026-03-15T10:30:00.000Z'),
    createdAt: new Date('2026-03-01T00:00:00.000Z'),
    updatedAt: new Date('2026-03-15T10:30:00.000Z'),
    ...overrides,
  }
}

describe('FeedsPage', () => {
  beforeEach(() => {
    mockListFeedsFn.mockReset()
    mockCreateFeedFn.mockReset()
    mockUpdateFeedFn.mockReset()
    mockToggleFeedActiveFn.mockReset()
    mockDeleteFeedFn.mockReset()
    mockCollectFeedFn.mockReset()
  })

  afterEach(() => {
    cleanup()
  })

  it('displays all Feeds with title, URL, active/disabled badge, and lastFetchedAt', () => {
    const feeds: Feed[] = [
      makeFeed({
        id: 1,
        title: 'Example Tech Blog',
        url: 'https://example.com/feed.xml',
        isActive: true,
        lastFetchedAt: new Date('2026-03-15T10:30:00.000Z'),
      }),
      makeFeed({
        id: 2,
        title: 'Paused Feed',
        url: 'https://paused.example.org/atom.xml',
        isActive: false,
        lastFetchedAt: null,
      }),
    ]

    render(<FeedsPage initialFeeds={feeds} />)

    expect(screen.getByText('Example Tech Blog')).toBeInTheDocument()
    expect(screen.getByText('https://example.com/feed.xml')).toBeInTheDocument()
    expect(screen.getByText('Active')).toBeInTheDocument()
    expect(screen.getByText(/2026-03-15|Mar 15, 2026/i)).toBeInTheDocument()

    expect(screen.getByText('Paused Feed')).toBeInTheDocument()
    expect(
      screen.getByText('https://paused.example.org/atom.xml'),
    ).toBeInTheDocument()
    expect(screen.getByText('Disabled')).toBeInTheDocument()
    expect(screen.getByText('Never')).toBeInTheDocument()
  })

  it('displays an empty state when no Feeds are configured', () => {
    render(<FeedsPage initialFeeds={[]} />)

    expect(screen.getByText(/no feeds added yet/i)).toBeInTheDocument()
  })

  it('opens the Add Feed modal from Configured Feeds header and adds a new Feed, then closes and resets', async () => {
    const created = makeFeed({
      id: 10,
      url: 'https://news.example.com/rss.xml',
      title: 'Custom News Title',
      description: 'Daily tech news',
      lastFetchedAt: null,
    })
    mockCreateFeedFn.mockResolvedValue(created)

    render(<FeedsPage initialFeeds={[]} />)

    expect(
      screen.queryByRole('dialog', { name: /add feed/i }),
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /add feed/i }))

    const dialog = screen.getByRole('dialog', { name: /add feed/i })
    const urlInput = within(dialog).getByLabelText(/feed url/i)
    const titleInput = within(dialog).getByLabelText(/custom title/i)
    const descriptionInput = within(dialog).getByLabelText(/description/i)

    fireEvent.change(urlInput, {
      target: { value: 'https://news.example.com/rss.xml' },
    })
    fireEvent.change(titleInput, { target: { value: 'Custom News Title' } })
    fireEvent.change(descriptionInput, { target: { value: 'Daily tech news' } })
    fireEvent.click(within(dialog).getByRole('button', { name: /add feed/i }))

    await waitFor(() => {
      expect(mockCreateFeedFn).toHaveBeenCalledWith({
        data: {
          url: 'https://news.example.com/rss.xml',
          title: 'Custom News Title',
          description: 'Daily tech news',
        },
      })
    })

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: /add feed/i }),
      ).not.toBeInTheDocument()
    })
    expect(await screen.findByText('Custom News Title')).toBeInTheDocument()
    expect(
      screen.getByText('https://news.example.com/rss.xml'),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /add feed/i }))
    const reopenedDialog = screen.getByRole('dialog', { name: /add feed/i })
    expect(within(reopenedDialog).getByLabelText(/feed url/i)).toHaveValue('')
    expect(within(reopenedDialog).getByLabelText(/custom title/i)).toHaveValue(
      '',
    )
    expect(within(reopenedDialog).getByLabelText(/description/i)).toHaveValue(
      '',
    )
  })

  it('closes the Add Feed modal on Cancel, Escape, and backdrop click when not submitting', () => {
    render(<FeedsPage initialFeeds={[]} />)

    fireEvent.click(screen.getByRole('button', { name: /add feed/i }))
    let dialog = screen.getByRole('dialog', { name: /add feed/i })
    fireEvent.change(within(dialog).getByLabelText(/feed url/i), {
      target: { value: 'https://example.com/draft.xml' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: /cancel/i }))
    expect(
      screen.queryByRole('dialog', { name: /add feed/i }),
    ).not.toBeInTheDocument()
    expect(mockCreateFeedFn).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: /add feed/i }))
    dialog = screen.getByRole('dialog', { name: /add feed/i })
    expect(within(dialog).getByLabelText(/feed url/i)).toHaveValue('')

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(
      screen.queryByRole('dialog', { name: /add feed/i }),
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /add feed/i }))
    dialog = screen.getByRole('dialog', { name: /add feed/i })
    const backdrop = dialog.parentElement as HTMLElement
    fireEvent.click(backdrop)
    expect(
      screen.queryByRole('dialog', { name: /add feed/i }),
    ).not.toBeInTheDocument()
  })

  it('does not dismiss the Add Feed modal on Escape or backdrop click while submitting', async () => {
    let resolveCreate!: (value: Feed) => void
    mockCreateFeedFn.mockImplementation(
      () =>
        new Promise<Feed>((resolve) => {
          resolveCreate = resolve
        }),
    )

    render(<FeedsPage initialFeeds={[]} />)

    fireEvent.click(screen.getByRole('button', { name: /add feed/i }))
    const dialog = screen.getByRole('dialog', { name: /add feed/i })
    fireEvent.change(within(dialog).getByLabelText(/feed url/i), {
      target: { value: 'https://news.example.com/rss.xml' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: /add feed/i }))

    expect(
      within(dialog).getByRole('button', { name: /adding feed/i }),
    ).toBeDisabled()

    fireEvent.keyDown(window, { key: 'Escape' })
    fireEvent.click(dialog.parentElement as HTMLElement)
    expect(screen.getByRole('dialog', { name: /add feed/i })).toBeInTheDocument()

    resolveCreate(
      makeFeed({
        id: 11,
        url: 'https://news.example.com/rss.xml',
        title: 'Resolved Feed',
      }),
    )

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: /add feed/i }),
      ).not.toBeInTheDocument()
    })
  })

  it('shows an inline validation error in the Add Feed modal when the URL is invalid without calling the server', async () => {
    render(<FeedsPage initialFeeds={[]} />)

    fireEvent.click(screen.getByRole('button', { name: /add feed/i }))
    const dialog = screen.getByRole('dialog', { name: /add feed/i })

    fireEvent.change(within(dialog).getByLabelText(/feed url/i), {
      target: { value: 'not-a-valid-url' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: /add feed/i }))

    await waitFor(() => {
      expect(mockShowErrorToast).toHaveBeenCalledWith(
        expect.stringMatching(/valid http:\/\/ or https:\/\/ url/i),
        expect.objectContaining({ id: 'add-feed-error' }),
      )
    })
    expect(screen.getByRole('dialog', { name: /add feed/i })).toBeInTheDocument()
    expect(mockCreateFeedFn).not.toHaveBeenCalled()
  })

  it('keeps the Add Feed modal open and shows an error alert when the server rejects a non-RSS/Atom feed', async () => {
    mockCreateFeedFn.mockRejectedValue(
      new Error('Feed URL did not return valid RSS or Atom XML.'),
    )

    render(<FeedsPage initialFeeds={[]} />)

    fireEvent.click(screen.getByRole('button', { name: /add feed/i }))
    const dialog = screen.getByRole('dialog', { name: /add feed/i })
    const urlInput = within(dialog).getByLabelText(/feed url/i)

    fireEvent.change(urlInput, {
      target: { value: 'https://example.com/not-a-feed.html' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: /add feed/i }))

    await waitFor(() => {
      expect(mockShowErrorToast).toHaveBeenCalledWith(
        'Feed URL did not return valid RSS or Atom XML.',
        expect.objectContaining({ id: 'add-feed-error' }),
      )
    })
    expect(screen.getByRole('dialog', { name: /add feed/i })).toBeInTheDocument()
    expect(urlInput).toHaveValue('https://example.com/not-a-feed.html')
  })

  it('edits a Feed title, URL, and description via the edit dialog', async () => {
    const original = makeFeed({
      id: 1,
      title: 'Original Title',
      url: 'https://example.com/feed.xml',
      description: 'Original description',
    })
    const updated = makeFeed({
      id: 1,
      title: 'Updated Title',
      url: 'https://example.com/new-feed.xml',
      description: 'Updated description',
    })
    mockUpdateFeedFn.mockResolvedValue(updated)

    render(<FeedsPage initialFeeds={[original]} />)

    fireEvent.click(
      screen.getByRole('button', { name: /edit original title/i }),
    )

    const dialog = screen.getByRole('dialog', { name: /edit feed/i })
    const titleInput = within(dialog).getByLabelText(/title/i)
    const urlInput = within(dialog).getByLabelText(/feed url/i)
    const descInput = within(dialog).getByLabelText(/description/i)

    expect(titleInput).toHaveValue('Original Title')
    expect(urlInput).toHaveValue('https://example.com/feed.xml')
    expect(descInput).toHaveValue('Original description')

    fireEvent.change(titleInput, { target: { value: 'Updated Title' } })
    fireEvent.change(urlInput, {
      target: { value: 'https://example.com/new-feed.xml' },
    })
    fireEvent.change(descInput, { target: { value: 'Updated description' } })
    fireEvent.click(within(dialog).getByRole('button', { name: /save changes/i }))

    await waitFor(() => {
      expect(mockUpdateFeedFn).toHaveBeenCalledWith({
        data: {
          id: 1,
          title: 'Updated Title',
          url: 'https://example.com/new-feed.xml',
          description: 'Updated description',
        },
      })
    })

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: /edit feed/i }),
      ).not.toBeInTheDocument()
    })
    expect(screen.getByText('Updated Title')).toBeInTheDocument()
    expect(
      screen.getByText('https://example.com/new-feed.xml'),
    ).toBeInTheDocument()
    expect(screen.getByText('Updated description')).toBeInTheDocument()
  })

  it('shows inline validation error in edit dialog and cancels without saving', async () => {
    const original = makeFeed({
      id: 1,
      title: 'Original Title',
      url: 'https://example.com/feed.xml',
    })

    render(<FeedsPage initialFeeds={[original]} />)

    fireEvent.click(
      screen.getByRole('button', { name: /edit original title/i }),
    )
    const dialog = screen.getByRole('dialog', { name: /edit feed/i })
    fireEvent.change(within(dialog).getByLabelText(/feed url/i), {
      target: { value: 'ftp://invalid.example.com/feed.xml' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: /save changes/i }))

    await waitFor(() => {
      expect(mockShowErrorToast).toHaveBeenCalledWith(
        expect.stringMatching(/valid http:\/\/ or https:\/\/ url/i),
        expect.objectContaining({ id: 'edit-feed-error' }),
      )
    })
    expect(mockUpdateFeedFn).not.toHaveBeenCalled()

    fireEvent.click(within(dialog).getByRole('button', { name: /cancel/i }))
    expect(
      screen.queryByRole('dialog', { name: /edit feed/i }),
    ).not.toBeInTheDocument()
    expect(screen.getByText('https://example.com/feed.xml')).toBeInTheDocument()
  })

  it('toggles a Feed between active and disabled states', async () => {
    const activeFeed = makeFeed({
      id: 1,
      title: 'Example Tech Blog',
      isActive: true,
    })
    const disabledFeed = { ...activeFeed, isActive: false }
    mockToggleFeedActiveFn
      .mockResolvedValueOnce(disabledFeed)
      .mockResolvedValueOnce(activeFeed)

    render(<FeedsPage initialFeeds={[activeFeed]} />)

    expect(screen.getByText('Active')).toBeInTheDocument()

    fireEvent.click(
      screen.getByRole('button', { name: /disable example tech blog/i }),
    )

    await waitFor(() => {
      expect(mockToggleFeedActiveFn).toHaveBeenCalledWith({
        data: { id: 1, isActive: false },
      })
    })
    expect(await screen.findByText('Disabled')).toBeInTheDocument()

    fireEvent.click(
      screen.getByRole('button', { name: /enable example tech blog/i }),
    )

    await waitFor(() => {
      expect(mockToggleFeedActiveFn).toHaveBeenCalledWith({
        data: { id: 1, isActive: true },
      })
    })
    expect(await screen.findByText('Active')).toBeInTheDocument()
  })

  it('opens a delete confirmation dialog warning about Articles and Fetch Runs, and deletes on confirm', async () => {
    const feed = makeFeed({
      id: 42,
      title: 'Feed To Remove',
      url: 'https://remove.example.com/feed.xml',
    })
    mockDeleteFeedFn.mockResolvedValue({ ok: true, id: 42 })

    render(<FeedsPage initialFeeds={[feed]} />)

    fireEvent.click(
      screen.getByRole('button', { name: /delete feed to remove/i }),
    )

    const dialog = screen.getByRole('dialog', { name: /delete feed/i })
    expect(dialog).toHaveTextContent(/articles/i)
    expect(dialog).toHaveTextContent(/fetch runs/i)
    expect(dialog).toHaveTextContent('Feed To Remove')

    fireEvent.click(within(dialog).getByRole('button', { name: /delete feed/i }))

    await waitFor(() => {
      expect(mockDeleteFeedFn).toHaveBeenCalledWith({ data: { id: 42 } })
    })

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: /delete feed/i }),
      ).not.toBeInTheDocument()
    })
    expect(screen.queryByText('Feed To Remove')).not.toBeInTheDocument()
    expect(screen.getByText(/no feeds added yet/i)).toBeInTheDocument()
  })

  it('closes the delete confirmation dialog without deleting when cancelled', () => {
    const feed = makeFeed({
      id: 42,
      title: 'Feed To Keep',
      url: 'https://keep.example.com/feed.xml',
    })

    render(<FeedsPage initialFeeds={[feed]} />)

    fireEvent.click(
      screen.getByRole('button', { name: /delete feed to keep/i }),
    )

    const dialog = screen.getByRole('dialog', { name: /delete feed/i })
    fireEvent.click(within(dialog).getByRole('button', { name: /cancel/i }))

    expect(
      screen.queryByRole('dialog', { name: /delete feed/i }),
    ).not.toBeInTheDocument()
    expect(mockDeleteFeedFn).not.toHaveBeenCalled()
    expect(screen.getByText('Feed To Keep')).toBeInTheDocument()
  })

  it('manually fetches an individual Feed with loading state and added/skipped summary', async () => {
    const feed = makeFeed({
      id: 7,
      title: 'Manual Fetch Blog',
      lastFetchedAt: null,
    })

    let resolveFetch!: (value: CollectFeedResult) => void
    mockCollectFeedFn.mockImplementation(
      () =>
        new Promise<CollectFeedResult>((resolve) => {
          resolveFetch = resolve
        }),
    )

    render(<FeedsPage initialFeeds={[feed]} />)

    const fetchButton = screen.getByRole('button', {
      name: /fetch manual fetch blog/i,
    })
    fireEvent.click(fetchButton)

    expect(mockCollectFeedFn).toHaveBeenCalledWith({ data: { feedId: 7 } })
    expect(fetchButton).toBeDisabled()
    expect(fetchButton).toHaveTextContent(/fetching/i)

    const fetchedAt = new Date('2026-04-01T08:15:00.000Z')
    resolveFetch({
      feedId: 7,
      status: 'success',
      trigger: 'manual',
      fetchRun: {
        id: 100,
        feedId: 7,
        status: 'success',
        trigger: 'manual',
        startedAt: fetchedAt,
        finishedAt: fetchedAt,
        durationMs: 250,
        addedCount: 5,
        skippedCount: 2,
        errorMessage: null,
      },
      addedCount: 5,
      skippedCount: 2,
      errorMessage: null,
      lastFetchedAt: fetchedAt,
    })

    expect(await screen.findByText(/5 added, 2 skipped/i)).toBeInTheDocument()
    expect(screen.getByText(/2026-04-01 16:15 GMT\+8/i)).toBeInTheDocument()
    expect(fetchButton).not.toBeDisabled()
  })

  it('displays an error message when manual Feed fetch fails', async () => {
    const feed = makeFeed({
      id: 8,
      title: 'Broken Feed',
    })

    mockCollectFeedFn.mockResolvedValue({
      feedId: 8,
      status: 'error',
      trigger: 'manual',
      fetchRun: {
        id: 101,
        feedId: 8,
        status: 'error',
        trigger: 'manual',
        startedAt: new Date('2026-04-01T08:15:00.000Z'),
        finishedAt: new Date('2026-04-01T08:15:00.000Z'),
        durationMs: 100,
        addedCount: 0,
        skippedCount: 0,
        errorMessage: 'Request timed out after 8000ms',
      },
      addedCount: 0,
      skippedCount: 0,
      errorMessage: 'Request timed out after 8000ms',
      lastFetchedAt: feed.lastFetchedAt,
    })

    render(<FeedsPage initialFeeds={[feed]} />)

    fireEvent.click(screen.getByRole('button', { name: /fetch broken feed/i }))

    expect(
      await screen.findByText(/request timed out after 8000ms/i),
    ).toBeInTheDocument()
  })

  it('fetches all active Feeds with live per-Feed progress and skips disabled Feeds', async () => {
    const activeOne = makeFeed({
      id: 1,
      title: 'Active Alpha',
      isActive: true,
      lastFetchedAt: null,
    })
    const disabledFeed = makeFeed({
      id: 2,
      title: 'Disabled Beta',
      isActive: false,
      lastFetchedAt: null,
    })
    const activeTwo = makeFeed({
      id: 3,
      title: 'Active Gamma',
      isActive: true,
      lastFetchedAt: null,
    })

    const resolvers = new Map<number, (result: CollectFeedResult) => void>()
    mockCollectFeedFn.mockImplementation(
      ({ data }: { data: { feedId: number } }) =>
        new Promise<CollectFeedResult>((resolve) => {
          resolvers.set(data.feedId, resolve)
        }),
    )

    render(<FeedsPage initialFeeds={[activeOne, disabledFeed, activeTwo]} />)

    const fetchAllButton = screen.getByRole('button', {
      name: /fetch all active feeds/i,
    })
    fireEvent.click(fetchAllButton)

    await waitFor(() => {
      expect(mockCollectFeedFn).toHaveBeenCalledTimes(2)
    })
    expect(mockCollectFeedFn).toHaveBeenCalledWith({ data: { feedId: 1 } })
    expect(mockCollectFeedFn).toHaveBeenCalledWith({ data: { feedId: 3 } })
    expect(mockCollectFeedFn).not.toHaveBeenCalledWith({ data: { feedId: 2 } })

    const progressRegion = screen.getByRole('region', {
      name: /bulk fetch progress/i,
    })
    expect(within(progressRegion).getByText('Active Alpha')).toBeInTheDocument()
    expect(within(progressRegion).getByText('Active Gamma')).toBeInTheDocument()
    expect(
      within(progressRegion).queryByText('Disabled Beta'),
    ).not.toBeInTheDocument()
    expect(within(progressRegion).getAllByText(/fetching/i)).toHaveLength(2)

    const now = new Date('2026-04-02T09:00:00.000Z')
    resolvers.get(1)?.({
      feedId: 1,
      status: 'success',
      trigger: 'manual',
      fetchRun: {
        id: 201,
        feedId: 1,
        status: 'success',
        trigger: 'manual',
        startedAt: now,
        finishedAt: now,
        durationMs: 90,
        addedCount: 3,
        skippedCount: 1,
        errorMessage: null,
      },
      addedCount: 3,
      skippedCount: 1,
      errorMessage: null,
      lastFetchedAt: now,
    })

    resolvers.get(3)?.({
      feedId: 3,
      status: 'error',
      trigger: 'manual',
      fetchRun: {
        id: 202,
        feedId: 3,
        status: 'error',
        trigger: 'manual',
        startedAt: now,
        finishedAt: now,
        durationMs: 90,
        addedCount: 0,
        skippedCount: 0,
        errorMessage: 'HTTP 500 Internal Server Error',
      },
      addedCount: 0,
      skippedCount: 0,
      errorMessage: 'HTTP 500 Internal Server Error',
      lastFetchedAt: null,
    })

    expect(
      await within(progressRegion).findByText(/3 added, 1 skipped/i),
    ).toBeInTheDocument()
    expect(
      await within(progressRegion).findByText(/http 500 internal server error/i),
    ).toBeInTheDocument()
    expect(fetchAllButton).not.toBeDisabled()
  })

  it('disables Fetch All Active Feeds when there are no active Feeds', () => {
    const disabledFeed = makeFeed({
      id: 2,
      title: 'Disabled Only',
      isActive: false,
    })

    render(<FeedsPage initialFeeds={[disabledFeed]} />)

    expect(
      screen.getByRole('button', { name: /fetch all active feeds/i }),
    ).toBeDisabled()
  })
})
