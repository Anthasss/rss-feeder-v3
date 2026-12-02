import { describe, expect, it } from 'vitest'
import type { Article, Feed, FetchRun, NewArticle, NewFetchRun } from '@/db/schema'
import type { FetchLike } from '@/lib/feed-fetcher'
import {
  DEFAULT_CRON_TIMEOUT_MS,
  handleCronFetchRequest,
  runCronFetch,
  type CronRepository,
} from './cron-core'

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

function createInMemoryCronRepo(initialFeeds: Feed[] = []): {
  repo: CronRepository
  feeds: Map<number, Feed>
  articles: Article[]
  fetchRuns: FetchRun[]
} {
  const feeds = new Map<number, Feed>(initialFeeds.map((f) => [f.id, { ...f }]))
  const articles: Article[] = []
  const fetchRuns: FetchRun[] = []
  let nextArticleId = 1
  let nextFetchRunId = 1

  const repo: CronRepository = {
    async listActiveFeeds() {
      return [...feeds.values()]
        .filter((f) => f.isActive)
        .sort((a, b) => a.id - b.id)
        .map((f) => ({ ...f }))
    },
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

describe('cron-core', () => {
  it('rejects requests without a valid Authorization: Bearer $CRON_SECRET header with HTTP 401', async () => {
    const { repo, fetchRuns } = createInMemoryCronRepo([makeFeed({ id: 1 })])

    const missingHeaderRes = await handleCronFetchRequest(
      new Request('https://example.com/api/cron/fetch'),
      { repo, cronSecret: 'super-secret' },
    )
    expect(missingHeaderRes.status).toBe(401)

    const wrongSchemeRes = await handleCronFetchRequest(
      new Request('https://example.com/api/cron/fetch', {
        headers: { Authorization: 'Basic super-secret' },
      }),
      { repo, cronSecret: 'super-secret' },
    )
    expect(wrongSchemeRes.status).toBe(401)

    const wrongSecretRes = await handleCronFetchRequest(
      new Request('https://example.com/api/cron/fetch', {
        headers: { Authorization: 'Bearer wrong-secret' },
      }),
      { repo, cronSecret: 'super-secret' },
    )
    expect(wrongSecretRes.status).toBe(401)

    const unsetSecretRes = await handleCronFetchRequest(
      new Request('https://example.com/api/cron/fetch', {
        headers: { Authorization: 'Bearer super-secret' },
      }),
      { repo, cronSecret: '' },
    )
    expect(unsetSecretRes.status).toBe(401)
    expect(fetchRuns).toHaveLength(0)
  })

  it('fetches active Feeds concurrently with bounded concurrency, skips disabled Feeds, and records cron Fetch Runs', async () => {
    const activeFeeds = [1, 2, 3, 4, 5].map((id) =>
      makeFeed({
        id,
        url: `https://example.com/feed-${id}.xml`,
        title: `Feed ${id}`,
        isActive: true,
      }),
    )
    const disabledFeed = makeFeed({
      id: 99,
      url: 'https://example.com/disabled.xml',
      title: 'Disabled Feed',
      isActive: false,
    })

    const { repo, articles, fetchRuns } = createInMemoryCronRepo([
      ...activeFeeds,
      disabledFeed,
    ])

    let inFlight = 0
    let maxInFlight = 0
    const fetchedUrls: string[] = []

    const mockFetch: FetchLike = async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString()
      fetchedUrls.push(url)
      expect(init?.signal).toBeInstanceOf(AbortSignal)

      inFlight++
      maxInFlight = Math.max(maxInFlight, inFlight)
      await new Promise((resolve) => setTimeout(resolve, 15))
      inFlight--

      const idMatch = url.match(/feed-(\d+)\.xml/)
      const feedNum = idMatch ? idMatch[1] : '0'
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
        <rss version="2.0">
          <channel>
            <title>Feed ${feedNum}</title>
            <item>
              <guid>item-${feedNum}-1</guid>
              <title>Article ${feedNum}</title>
              <link>https://example.com/articles/${feedNum}</link>
            </item>
          </channel>
        </rss>`

      return new Response(xml, {
        status: 200,
        headers: { 'Content-Type': 'application/rss+xml' },
      })
    }

    const res = await handleCronFetchRequest(
      new Request('https://example.com/api/cron/fetch', {
        headers: { Authorization: 'Bearer cron-secret-123' },
      }),
      {
        repo,
        fetch: mockFetch,
        concurrency: 2,
        cronSecret: 'cron-secret-123',
      },
    )

    expect(res.status).toBe(200)
    const body = (await res.json()) as {
      ok: boolean
      totalActiveFeeds: number
      succeededCount: number
      failedCount: number
      addedCount: number
      skippedCount: number
    }

    expect(body).toMatchObject({
      ok: true,
      totalActiveFeeds: 5,
      succeededCount: 5,
      failedCount: 0,
      addedCount: 5,
      skippedCount: 0,
    })
    expect(maxInFlight).toBe(2)
    expect(fetchedUrls).not.toContain('https://example.com/disabled.xml')
    expect(articles).toHaveLength(5)
    expect(fetchRuns).toHaveLength(5)
    expect(fetchRuns.every((run) => run.trigger === 'cron')).toBe(true)
    expect(fetchRuns.every((run) => run.status === 'success')).toBe(true)
  })

  it('isolates individual Feed failures and enforces per-Feed timeout without aborting other Feeds', async () => {
    const feed1 = makeFeed({
      id: 1,
      url: 'https://example.com/broken.xml',
      title: 'Broken Feed',
    })
    const feed2 = makeFeed({
      id: 2,
      url: 'https://example.com/slow.xml',
      title: 'Slow Feed',
    })
    const feed3 = makeFeed({
      id: 3,
      url: 'https://example.com/healthy.xml',
      title: 'Healthy Feed',
    })

    const { repo, articles, fetchRuns } = createInMemoryCronRepo([
      feed1,
      feed2,
      feed3,
    ])

    const mockFetch: FetchLike = async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url.includes('broken.xml')) {
        return new Response('Server Error', { status: 500, statusText: 'Internal Server Error' })
      }
      if (url.includes('slow.xml')) {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const err = new Error('The operation was aborted due to timeout')
            err.name = 'TimeoutError'
            reject(err)
          })
        })
      }
      const xml = `<?xml version="1.0" encoding="UTF-8"?>
        <rss version="2.0">
          <channel>
            <title>Healthy Feed</title>
            <item>
              <guid>healthy-1</guid>
              <title>Healthy Article</title>
              <link>https://example.com/healthy-1</link>
            </item>
          </channel>
        </rss>`
      return new Response(xml, { status: 200 })
    }

    expect(DEFAULT_CRON_TIMEOUT_MS).toBe(8000)

    const summary = await runCronFetch({
      repo,
      fetch: mockFetch,
      timeoutMs: 30,
      concurrency: 3,
    })

    expect(summary.ok).toBe(false)
    expect(summary.totalActiveFeeds).toBe(3)
    expect(summary.succeededCount).toBe(1)
    expect(summary.failedCount).toBe(2)
    expect(summary.addedCount).toBe(1)
    expect(articles).toHaveLength(1)

    expect(fetchRuns).toHaveLength(3)
    const brokenRun = fetchRuns.find((r) => r.feedId === 1)
    const slowRun = fetchRuns.find((r) => r.feedId === 2)
    const healthyRun = fetchRuns.find((r) => r.feedId === 3)

    expect(brokenRun?.status).toBe('error')
    expect(brokenRun?.trigger).toBe('cron')
    expect(brokenRun?.errorMessage).toContain('500')

    expect(slowRun?.status).toBe('error')
    expect(slowRun?.trigger).toBe('cron')
    expect(slowRun?.errorMessage).toContain('timed out')

    expect(healthyRun?.status).toBe('success')
    expect(healthyRun?.trigger).toBe('cron')
    expect(healthyRun?.addedCount).toBe(1)
  })

  it('returns an empty success summary when there are no active Feeds', async () => {
    const { repo, fetchRuns } = createInMemoryCronRepo([
      makeFeed({ id: 1, isActive: false }),
    ])

    const summary = await runCronFetch({ repo })

    expect(summary).toEqual({
      ok: true,
      totalActiveFeeds: 0,
      succeededCount: 0,
      failedCount: 0,
      addedCount: 0,
      skippedCount: 0,
      results: [],
    })
    expect(fetchRuns).toHaveLength(0)
  })
})
