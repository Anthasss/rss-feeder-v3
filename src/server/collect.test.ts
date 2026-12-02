import { describe, expect, it, vi } from 'vitest'
import {
  articles,
  type Article,
  type Feed,
  type FetchRun,
  type NewArticle,
  type NewFetchRun,
} from '@/db/schema'
import { FeedNotFoundError } from './feeds-core'
import {
  collectFeed,
  createDrizzleCollectionRepository,
  type CollectionRepository,
} from './collect-core'

function makeFeed(overrides: Partial<Feed> = {}): Feed {
  const now = new Date('2026-01-01T00:00:00.000Z')
  return {
    id: 1,
    url: 'https://example.com/feed.xml',
    title: 'Example Feed',
    description: 'Example description',
    siteUrl: 'https://example.com',
    isActive: true,
    lastFetchedAt: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  }
}

function createInMemoryCollectionRepo(initialFeeds: Feed[] = []): {
  repo: CollectionRepository
  feeds: Map<number, Feed>
  articles: Article[]
  fetchRuns: FetchRun[]
} {
  const feeds = new Map<number, Feed>(initialFeeds.map((f) => [f.id, { ...f }]))
  const articles: Article[] = []
  const fetchRuns: FetchRun[] = []
  let nextArticleId = 1
  let nextFetchRunId = 1

  const repo: CollectionRepository = {
    async findFeedById(id) {
      const found = feeds.get(id)
      return found ? { ...found } : null
    },
    async insertArticlesIgnoreDuplicates(feedId, items: NewArticle[]) {
      let addedCount = 0
      for (const item of items) {
        const exists = articles.some(
          (a) => a.feedId === feedId && a.externalId === item.externalId,
        )
        if (exists) continue
        articles.push({
          id: nextArticleId++,
          feedId,
          externalId: item.externalId,
          title: item.title,
          url: item.url ?? null,
          author: item.author ?? null,
          contentHtml: item.contentHtml ?? null,
          contentText: item.contentText ?? null,
          publishedAt: item.publishedAt ?? null,
          collectedAt: item.collectedAt ?? new Date(),
          saranStatus: item.saranStatus ?? 'pending',
          saranError: item.saranError ?? null,
          saranProcessedAt: item.saranProcessedAt ?? null,
        })
        addedCount++
      }
      return { addedCount }
    },
    async updateFeedLastFetchedAt(feedId, lastFetchedAt) {
      const existing = feeds.get(feedId)
      if (!existing) return null
      const updated: Feed = {
        ...existing,
        lastFetchedAt,
        updatedAt: lastFetchedAt,
      }
      feeds.set(feedId, updated)
      return { ...updated }
    },
    async createFetchRun(input: NewFetchRun) {
      const run: FetchRun = {
        id: nextFetchRunId++,
        feedId: input.feedId,
        status: input.status,
        trigger: input.trigger,
        startedAt: input.startedAt,
        finishedAt: input.finishedAt ?? null,
        durationMs: input.durationMs ?? null,
        addedCount: input.addedCount ?? 0,
        skippedCount: input.skippedCount ?? 0,
        errorMessage: input.errorMessage ?? null,
      }
      fetchRuns.push(run)
      return { ...run }
    },
  }

  return { repo, feeds, articles, fetchRuns }
}

const RSS_TWO_ITEMS = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Example Feed</title>
    <link>https://example.com</link>
    <description>Example description</description>
    <item>
      <guid>item-1</guid>
      <title>First Article</title>
      <link>https://example.com/1</link>
      <description><![CDATA[<p>Hello <b>world</b><script>alert(1)</script></p>]]></description>
      <pubDate>Mon, 02 Jan 2026 10:00:00 GMT</pubDate>
    </item>
    <item>
      <guid>item-2</guid>
      <title>Second Article</title>
      <link>https://example.com/2</link>
      <description>Second body</description>
      <pubDate>Tue, 03 Jan 2026 10:00:00 GMT</pubDate>
    </item>
  </channel>
</rss>`

describe('collectFeed', () => {
  it('fetches XML via fetch seam, inserts new Articles, updates lastFetchedAt, and records a success Fetch Run', async () => {
    const feed = makeFeed()
    const { repo, feeds, articles, fetchRuns } = createInMemoryCollectionRepo([feed])

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(RSS_TWO_ITEMS, {
        status: 200,
        headers: { 'content-type': 'application/rss+xml' },
      }),
    )

    const times = [
      new Date('2026-01-10T12:00:00.000Z'),
      new Date('2026-01-10T12:00:00.250Z'),
    ]
    let timeIdx = 0

    const result = await collectFeed(
      { feedId: feed.id, trigger: 'manual' },
      { repo, fetch: fetchMock, now: () => times[timeIdx++] ?? times[1] },
    )

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(result.status).toBe('success')
    expect(result.trigger).toBe('manual')
    expect(result.addedCount).toBe(2)
    expect(result.skippedCount).toBe(0)
    expect(result.errorMessage).toBeNull()
    expect(result.lastFetchedAt).toEqual(new Date('2026-01-10T12:00:00.250Z'))

    expect(articles).toHaveLength(2)
    expect(articles[0]).toMatchObject({
      feedId: feed.id,
      externalId: 'item-1',
      title: 'First Article',
      url: 'https://example.com/1',
      contentText: 'Hello world',
    })
    expect(articles[0].contentHtml).not.toContain('<script>')

    expect(feeds.get(feed.id)?.lastFetchedAt).toEqual(
      new Date('2026-01-10T12:00:00.250Z'),
    )

    expect(fetchRuns).toHaveLength(1)
    expect(fetchRuns[0]).toMatchObject({
      feedId: feed.id,
      status: 'success',
      trigger: 'manual',
      startedAt: new Date('2026-01-10T12:00:00.000Z'),
      finishedAt: new Date('2026-01-10T12:00:00.250Z'),
      durationMs: 250,
      addedCount: 2,
      skippedCount: 0,
      errorMessage: null,
    })
  })

  it('skips duplicate Articles on repeated fetches without overwriting existing rows and reports exact addedCount/skippedCount', async () => {
    const feed = makeFeed()
    const { repo, articles: storedArticles, fetchRuns } =
      createInMemoryCollectionRepo([feed])

    const rssThreeItemsWithUpdatedTitle = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Example Feed</title>
    <link>https://example.com</link>
    <item>
      <guid>item-1</guid>
      <title>First Article (Modified Upstream)</title>
      <link>https://example.com/1</link>
      <description>Modified body</description>
    </item>
    <item>
      <guid>item-2</guid>
      <title>Second Article</title>
      <link>https://example.com/2</link>
    </item>
    <item>
      <guid>item-3</guid>
      <title>Third Article</title>
      <link>https://example.com/3</link>
    </item>
  </channel>
</rss>`

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(RSS_TWO_ITEMS, { status: 200 }))
      .mockResolvedValueOnce(
        new Response(rssThreeItemsWithUpdatedTitle, { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(rssThreeItemsWithUpdatedTitle, { status: 200 }),
      )

    const first = await collectFeed({ feedId: feed.id }, { repo, fetch: fetchMock })
    expect(first.addedCount).toBe(2)
    expect(first.skippedCount).toBe(0)
    expect(first.trigger).toBe('manual')

    const second = await collectFeed({ feedId: feed.id }, { repo, fetch: fetchMock })
    expect(second.addedCount).toBe(1)
    expect(second.skippedCount).toBe(2)

    const third = await collectFeed({ feedId: feed.id }, { repo, fetch: fetchMock })
    expect(third.addedCount).toBe(0)
    expect(third.skippedCount).toBe(3)

    expect(storedArticles).toHaveLength(3)
    // Original title preserved (ON CONFLICT DO NOTHING, never overwritten)
    expect(storedArticles.find((a) => a.externalId === 'item-1')?.title).toBe(
      'First Article',
    )
    expect(fetchRuns).toHaveLength(3)
  })

  it('handles feeds with zero articles and updates lastFetchedAt', async () => {
    const feed = makeFeed()
    const { repo, articles: storedArticles, fetchRuns } =
      createInMemoryCollectionRepo([feed])

    const emptyRss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>Empty Feed</title></channel></rss>`

    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(emptyRss, { status: 200 }))

    const result = await collectFeed(
      { feedId: feed.id, trigger: 'cron' },
      { repo, fetch: fetchMock },
    )

    expect(result.status).toBe('success')
    expect(result.trigger).toBe('cron')
    expect(result.addedCount).toBe(0)
    expect(result.skippedCount).toBe(0)
    expect(result.lastFetchedAt).toBeInstanceOf(Date)
    expect(storedArticles).toHaveLength(0)
    expect(fetchRuns[0]).toMatchObject({
      status: 'success',
      trigger: 'cron',
      addedCount: 0,
      skippedCount: 0,
    })
  })

  it('records an error Fetch Run without crashing or updating lastFetchedAt when fetch fails', async () => {
    const previousFetchTime = new Date('2026-01-05T08:00:00.000Z')
    const feed = makeFeed({ lastFetchedAt: previousFetchTime })
    const { repo, feeds, fetchRuns } = createInMemoryCollectionRepo([feed])

    const fetchMock = vi.fn().mockResolvedValue(
      new Response('Server Error', {
        status: 502,
        statusText: 'Bad Gateway',
      }),
    )

    const times = [
      new Date('2026-01-10T12:00:00.000Z'),
      new Date('2026-01-10T12:00:00.400Z'),
    ]
    let timeIdx = 0

    const result = await collectFeed(
      { feedId: feed.id, trigger: 'manual' },
      { repo, fetch: fetchMock, now: () => times[timeIdx++] ?? times[1] },
    )

    expect(result.status).toBe('error')
    expect(result.addedCount).toBe(0)
    expect(result.skippedCount).toBe(0)
    expect(result.errorMessage).toContain('502')
    expect(result.lastFetchedAt).toEqual(previousFetchTime)
    expect(feeds.get(feed.id)?.lastFetchedAt).toEqual(previousFetchTime)

    expect(fetchRuns).toHaveLength(1)
    expect(fetchRuns[0]).toMatchObject({
      feedId: feed.id,
      status: 'error',
      trigger: 'manual',
      startedAt: new Date('2026-01-10T12:00:00.000Z'),
      finishedAt: new Date('2026-01-10T12:00:00.400Z'),
      durationMs: 400,
      addedCount: 0,
      skippedCount: 0,
    })
    expect(fetchRuns[0].errorMessage).toContain('502')
  })

  it('records an error Fetch Run when XML parsing fails', async () => {
    const feed = makeFeed()
    const { repo, fetchRuns } = createInMemoryCollectionRepo([feed])

    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response('not xml at all', { status: 200 }))

    const result = await collectFeed(
      { feedId: feed.id },
      { repo, fetch: fetchMock },
    )

    expect(result.status).toBe('error')
    expect(result.errorMessage).toBeTruthy()
    expect(fetchRuns).toHaveLength(1)
    expect(fetchRuns[0].status).toBe('error')
  })

  it('throws FeedNotFoundError when the Feed does not exist', async () => {
    const { repo, fetchRuns } = createInMemoryCollectionRepo([])

    await expect(
      collectFeed({ feedId: 999 }, { repo }),
    ).rejects.toBeInstanceOf(FeedNotFoundError)
    expect(fetchRuns).toHaveLength(0)
  })
})

describe('createDrizzleCollectionRepository', () => {
  it('uses onConflictDoNothing on (feedId, externalId) and skips insert when items are empty', async () => {
    const returning = vi.fn().mockResolvedValue([{ id: 10 }, { id: 11 }])
    const onConflictDoNothing = vi.fn().mockReturnValue({ returning })
    const values = vi.fn().mockReturnValue({ onConflictDoNothing })
    const insert = vi.fn().mockReturnValue({ values })

    const fakeDb = { insert } as unknown as Parameters<
      typeof createDrizzleCollectionRepository
    >[0]

    const repo = createDrizzleCollectionRepository(fakeDb)

    const emptyResult = await repo.insertArticlesIgnoreDuplicates(1, [])
    expect(emptyResult).toEqual({ addedCount: 0 })
    expect(insert).not.toHaveBeenCalled()

    const items: NewArticle[] = [
      { feedId: 1, externalId: 'a', title: 'A' },
      { feedId: 1, externalId: 'b', title: 'B' },
      { feedId: 1, externalId: 'c', title: 'C' },
    ]
    const result = await repo.insertArticlesIgnoreDuplicates(1, items)
    expect(result).toEqual({ addedCount: 2 })
    expect(insert).toHaveBeenCalledWith(articles)
    expect(values).toHaveBeenCalledWith(items)
    expect(onConflictDoNothing).toHaveBeenCalledWith({
      target: [articles.feedId, articles.externalId],
    })
  })
})
