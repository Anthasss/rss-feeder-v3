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

const mockListFeedsFn = vi.fn()
const mockCreateFeedFn = vi.fn()
const mockUpdateFeedFn = vi.fn()
const mockToggleFeedActiveFn = vi.fn()
const mockDeleteFeedFn = vi.fn()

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

  it('adds a new Feed with URL and optional custom title, then clears the form', async () => {
    const created = makeFeed({
      id: 10,
      url: 'https://news.example.com/rss.xml',
      title: 'Custom News Title',
      lastFetchedAt: null,
    })
    mockCreateFeedFn.mockResolvedValue(created)

    render(<FeedsPage initialFeeds={[]} />)

    const urlInput = screen.getByLabelText(/feed url/i)
    const titleInput = screen.getByLabelText(/custom title/i)

    fireEvent.change(urlInput, {
      target: { value: 'https://news.example.com/rss.xml' },
    })
    fireEvent.change(titleInput, { target: { value: 'Custom News Title' } })
    fireEvent.click(screen.getByRole('button', { name: /add feed/i }))

    await waitFor(() => {
      expect(mockCreateFeedFn).toHaveBeenCalledWith({
        data: {
          url: 'https://news.example.com/rss.xml',
          title: 'Custom News Title',
          description: undefined,
        },
      })
    })

    expect(await screen.findByText('Custom News Title')).toBeInTheDocument()
    expect(
      screen.getByText('https://news.example.com/rss.xml'),
    ).toBeInTheDocument()
    expect(urlInput).toHaveValue('')
    expect(titleInput).toHaveValue('')
  })

  it('shows an inline validation error when the URL is invalid without calling the server', async () => {
    render(<FeedsPage initialFeeds={[]} />)

    fireEvent.change(screen.getByLabelText(/feed url/i), {
      target: { value: 'not-a-valid-url' },
    })
    fireEvent.click(screen.getByRole('button', { name: /add feed/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /valid http:\/\/ or https:\/\/ url/i,
    )
    expect(mockCreateFeedFn).not.toHaveBeenCalled()
  })

  it('shows an inline validation error when the server rejects a non-RSS/Atom feed', async () => {
    mockCreateFeedFn.mockRejectedValue(
      new Error('Feed URL did not return valid RSS or Atom XML.'),
    )

    render(<FeedsPage initialFeeds={[]} />)

    const urlInput = screen.getByLabelText(/feed url/i)
    fireEvent.change(urlInput, {
      target: { value: 'https://example.com/not-a-feed.html' },
    })
    fireEvent.click(screen.getByRole('button', { name: /add feed/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Feed URL did not return valid RSS or Atom XML.',
    )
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

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      /valid http:\/\/ or https:\/\/ url/i,
    )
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
})
