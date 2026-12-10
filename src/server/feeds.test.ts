import { describe, expect, it, vi } from 'vitest'
import type { Feed } from '@/db/schema'
import { FeedValidationError } from '@/lib/feed-errors'
import { FeedFetchError } from '@/lib/feed-fetcher'
import { FeedParseError, type ParsedFeed } from '@/lib/feed-parser'
import { FeedUrlError } from '@/lib/ssrf'
import {
  DuplicateFeedUrlError,
  FeedNotFoundError,
  createFeed,
  deleteFeed,
  listFeeds,
  toggleFeedActive,
  updateFeed,
  type FeedRepository,
} from './feeds-core'

function createInMemoryFeedRepo(initial: Feed[] = []): FeedRepository {
  let nextId = initial.reduce((max, f) => Math.max(max, f.id), 0) + 1
  const store = new Map<number, Feed>(initial.map((f) => [f.id, { ...f }]))

  return {
    async listFeeds() {
      return [...store.values()].sort((a, b) => a.id - b.id)
    },
    async findFeedById(id) {
      const found = store.get(id)
      return found ? { ...found } : null
    },
    async findFeedByUrl(url) {
      for (const feed of store.values()) {
        if (feed.url === url) return { ...feed }
      }
      return null
    },
    async createFeed(input) {
      const now = new Date('2026-01-01T00:00:00.000Z')
      const feed: Feed = {
        id: nextId++,
        url: input.url,
        title: input.title,
        description: input.description,
        siteUrl: input.siteUrl,
        isActive: true,
        lastFetchedAt: null,
        createdAt: now,
        updatedAt: now,
      }
      store.set(feed.id, feed)
      return { ...feed }
    },
    async updateFeed(id, input) {
      const existing = store.get(id)
      if (!existing) return null
      const updated: Feed = {
        ...existing,
        url: input.url,
        title: input.title,
        description: input.description,
        siteUrl: input.siteUrl,
        updatedAt: new Date('2026-01-02T00:00:00.000Z'),
      }
      store.set(id, updated)
      return { ...updated }
    },
    async setFeedActive(id, isActive) {
      const existing = store.get(id)
      if (!existing) return null
      const updated: Feed = {
        ...existing,
        isActive,
        updatedAt: new Date('2026-01-02T00:00:00.000Z'),
      }
      store.set(id, updated)
      return { ...updated }
    },
    async deleteFeed(id) {
      return store.delete(id)
    },
  }
}

describe('Feed CRUD core', () => {
  it('creates a Feed, validates XML immediately, and auto-populates blank title and description', async () => {
    const repo = createInMemoryFeedRepo()
    const parsed: ParsedFeed = {
      title: 'Example Tech Blog',
      description: 'Daily engineering notes',
      siteUrl: 'https://example.com',
      articles: [],
    }
    const fetchFeed = vi.fn().mockResolvedValue(parsed)

    const created = await createFeed(
      { url: 'https://example.com/feed.xml', title: '   ', description: '' },
      { repo, fetchFeed },
    )

    expect(fetchFeed).toHaveBeenCalledWith('https://example.com/feed.xml')
    expect(created).toMatchObject({
      url: 'https://example.com/feed.xml',
      title: 'Example Tech Blog',
      description: 'Daily engineering notes',
      siteUrl: 'https://example.com',
      isActive: true,
      lastFetchedAt: null,
    })
    expect(await repo.listFeeds()).toHaveLength(1)
  })

  it('keeps explicit title and description when creating a Feed', async () => {
    const repo = createInMemoryFeedRepo()
    const fetchFeed = vi.fn().mockResolvedValue({
      title: 'Discovered Title',
      description: 'Discovered Description',
      siteUrl: 'https://example.com',
      articles: [],
    } satisfies ParsedFeed)

    const created = await createFeed(
      {
        url: 'https://example.com/rss.xml',
        title: 'Custom Feed Name',
        description: 'Custom description',
      },
      { repo, fetchFeed },
    )

    expect(created.title).toBe('Custom Feed Name')
    expect(created.description).toBe('Custom description')
  })

  it('rejects SSRF and invalid URLs without fetching or persisting', async () => {
    const repo = createInMemoryFeedRepo()
    const fetchFeed = vi.fn()

    await expect(
      createFeed({ url: 'http://127.0.0.1/feed.xml' }, { repo, fetchFeed }),
    ).rejects.toThrow(FeedUrlError)
    await expect(
      createFeed({ url: 'ftp://example.com/feed.xml' }, { repo, fetchFeed }),
    ).rejects.toThrow(FeedUrlError)

    expect(fetchFeed).not.toHaveBeenCalled()
    expect(await repo.listFeeds()).toHaveLength(0)
  })

  it('rejects duplicate Feed URLs without fetching or persisting', async () => {
    const repo = createInMemoryFeedRepo()
    const fetchFeed = vi.fn().mockResolvedValue({
      title: 'Existing Feed',
      description: null,
      siteUrl: null,
      articles: [],
    } satisfies ParsedFeed)

    await createFeed({ url: 'https://example.com/feed.xml' }, { repo, fetchFeed })
    fetchFeed.mockClear()

    await expect(
      createFeed({ url: 'https://example.com/feed.xml' }, { repo, fetchFeed }),
    ).rejects.toThrow(DuplicateFeedUrlError)

    expect(fetchFeed).not.toHaveBeenCalled()
    expect(await repo.listFeeds()).toHaveLength(1)
  })

  it('rejects unreachable URLs and non-feed XML without persisting', async () => {
    const repo = createInMemoryFeedRepo()
    const unreachableFetch = vi
      .fn()
      .mockRejectedValue(new FeedFetchError('Feed request failed with HTTP 404', 404))

    await expect(
      createFeed(
        { url: 'https://example.com/missing.xml' },
        { repo, fetchFeed: unreachableFetch },
      ),
    ).rejects.toThrow(FeedFetchError)

    const nonFeedFetch = vi
      .fn()
      .mockRejectedValue(new FeedParseError('Unsupported XML root'))

    await expect(
      createFeed(
        { url: 'https://example.com/page.html' },
        { repo, fetchFeed: nonFeedFetch },
      ),
    ).rejects.toThrow(FeedParseError)

    expect(await repo.listFeeds()).toHaveLength(0)
  })

  it('lists all Feeds with active state, URL, title, description, and lastFetchedAt', async () => {
    const lastFetchedAt = new Date('2026-01-15T12:00:00.000Z')
    const repo = createInMemoryFeedRepo([
      {
        id: 1,
        url: 'https://a.example.com/feed.xml',
        title: 'Feed A',
        description: 'Desc A',
        siteUrl: 'https://a.example.com',
        isActive: true,
        lastFetchedAt,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      },
      {
        id: 2,
        url: 'https://b.example.com/atom.xml',
        title: 'Feed B',
        description: null,
        siteUrl: null,
        isActive: false,
        lastFetchedAt: null,
        createdAt: new Date('2026-01-02T00:00:00.000Z'),
        updatedAt: new Date('2026-01-02T00:00:00.000Z'),
      },
    ])

    const result = await listFeeds({ repo })
    expect(result).toHaveLength(2)
    expect(result[0]).toMatchObject({
      id: 1,
      url: 'https://a.example.com/feed.xml',
      title: 'Feed A',
      description: 'Desc A',
      isActive: true,
      lastFetchedAt,
    })
    expect(result[1]).toMatchObject({
      id: 2,
      url: 'https://b.example.com/atom.xml',
      title: 'Feed B',
      description: null,
      isActive: false,
      lastFetchedAt: null,
    })
  })

  it('edits Feed title and description without re-fetching when URL is unchanged', async () => {
    const repo = createInMemoryFeedRepo([
      {
        id: 1,
        url: 'https://example.com/feed.xml',
        title: 'Old Title',
        description: 'Old Desc',
        siteUrl: 'https://example.com',
        isActive: true,
        lastFetchedAt: null,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      },
    ])
    const fetchFeed = vi.fn()

    const updated = await updateFeed(
      {
        id: 1,
        url: 'https://example.com/feed.xml',
        title: 'New Title',
        description: '  ',
      },
      { repo, fetchFeed },
    )

    expect(fetchFeed).not.toHaveBeenCalled()
    expect(updated.title).toBe('New Title')
    expect(updated.description).toBeNull()
  })

  it('rejects empty title when editing a Feed without changing its URL', async () => {
    const repo = createInMemoryFeedRepo([
      {
        id: 1,
        url: 'https://example.com/feed.xml',
        title: 'Old Title',
        description: null,
        siteUrl: null,
        isActive: true,
        lastFetchedAt: null,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      },
    ])
    const fetchFeed = vi.fn()

    await expect(
      updateFeed(
        { id: 1, url: 'https://example.com/feed.xml', title: '   ' },
        { repo, fetchFeed },
      ),
    ).rejects.toThrow(FeedValidationError)
    expect(fetchFeed).not.toHaveBeenCalled()
  })

  it('re-validates and re-fetches when editing a Feed URL, and rejects duplicate or invalid URLs', async () => {
    const repo = createInMemoryFeedRepo([
      {
        id: 1,
        url: 'https://example.com/old.xml',
        title: 'Feed 1',
        description: 'Old',
        siteUrl: 'https://example.com',
        isActive: true,
        lastFetchedAt: null,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      },
      {
        id: 2,
        url: 'https://other.example.com/feed.xml',
        title: 'Feed 2',
        description: null,
        siteUrl: null,
        isActive: true,
        lastFetchedAt: null,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      },
    ])
    const fetchFeed = vi.fn().mockResolvedValue({
      title: 'Discovered New Feed',
      description: 'Discovered New Desc',
      siteUrl: 'https://new.example.com',
      articles: [],
    } satisfies ParsedFeed)

    await expect(
      updateFeed(
        { id: 1, url: 'https://other.example.com/feed.xml', title: 'Feed 1' },
        { repo, fetchFeed },
      ),
    ).rejects.toThrow(DuplicateFeedUrlError)

    await expect(
      updateFeed(
        { id: 1, url: 'http://localhost:8080/feed.xml', title: 'Feed 1' },
        { repo, fetchFeed },
      ),
    ).rejects.toThrow(FeedUrlError)
    expect(fetchFeed).not.toHaveBeenCalled()

    const updated = await updateFeed(
      { id: 1, url: 'https://new.example.com/rss.xml', title: '' },
      { repo, fetchFeed },
    )

    expect(fetchFeed).toHaveBeenCalledWith('https://new.example.com/rss.xml')
    expect(updated).toMatchObject({
      id: 1,
      url: 'https://new.example.com/rss.xml',
      title: 'Discovered New Feed',
      description: 'Discovered New Desc',
      siteUrl: 'https://new.example.com',
    })
  })

  it('toggles a Feed active state and throws FeedNotFoundError for unknown id', async () => {
    const repo = createInMemoryFeedRepo([
      {
        id: 1,
        url: 'https://example.com/feed.xml',
        title: 'Feed 1',
        description: null,
        siteUrl: null,
        isActive: true,
        lastFetchedAt: null,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      },
    ])

    const disabled = await toggleFeedActive({ id: 1, isActive: false }, { repo })
    expect(disabled.isActive).toBe(false)

    const reEnabled = await toggleFeedActive({ id: 1 }, { repo })
    expect(reEnabled.isActive).toBe(true)

    await expect(toggleFeedActive({ id: 999 }, { repo })).rejects.toThrow(
      FeedNotFoundError,
    )
  })

  it('deletes a Feed and throws FeedNotFoundError for unknown id', async () => {
    const repo = createInMemoryFeedRepo([
      {
        id: 1,
        url: 'https://example.com/feed.xml',
        title: 'Feed 1',
        description: null,
        siteUrl: null,
        isActive: true,
        lastFetchedAt: null,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      },
    ])

    const result = await deleteFeed({ id: 1 }, { repo })
    expect(result).toEqual({ ok: true, id: 1 })
    expect(await listFeeds({ repo })).toHaveLength(0)

    await expect(deleteFeed({ id: 1 }, { repo })).rejects.toThrow(
      FeedNotFoundError,
    )
  })
})
