import { describe, expect, it, vi } from 'vitest'
import type {
  Article,
  Feed,
  FetchRun,
  NewArticle,
  NewFetchRun,
  SaranStatus,
} from '@/db/schema'
import type { FetchLike } from '@/lib/feed-fetcher'
import {
  DEFAULT_CRON_SARAN_BATCH_LIMIT,
  DEFAULT_CRON_TIMEOUT_MS,
  handleCronFetchRequest,
  runCronFetch,
  type CronRepository,
} from './cron-core'
import type { GenerateSaranFn, SaranItemDto } from './saran-core'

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

function makeArticle(overrides: Partial<Article> = {}): Article {
  const now = new Date('2026-01-01T00:00:00.000Z')
  return {
    id: 1,
    feedId: 1,
    externalId: 'ext-1',
    title: 'Warga Mengeluh Jalan Rusak',
    url: 'https://example.com/articles/1',
    author: null,
    contentHtml: null,
    contentText:
      'Warga desa mengeluhkan jalan rusak parah sejak enam bulan terakhir sehingga menghambat aktivitas ekonomi dan akses sekolah anak-anak setiap hari. Pemerintah daerah diminta segera melakukan perbaikan.',
    publishedAt: now,
    collectedAt: now,
    saranStatus: 'pending',
    saranError: null,
    saranProcessedAt: null,
    ...overrides,
  }
}

function createInMemoryCronRepo(
  initialFeeds: Feed[] = [],
  initialArticles: Article[] = [],
  initialPersonas: string[] = [
    'mahasiswa santai',
    'ibu rumah tangga',
    'pedagang kecil',
  ],
): {
  repo: CronRepository
  feeds: Map<number, Feed>
  articles: Article[]
  fetchRuns: FetchRun[]
  saranRows: SaranItemDto[]
} {
  const feeds = new Map<number, Feed>(initialFeeds.map((f) => [f.id, { ...f }]))
  const articles: Article[] = initialArticles.map((a) => ({ ...a }))
  const personas = [...initialPersonas]
  const fetchRuns: FetchRun[] = []
  const saranRows: SaranItemDto[] = []
  let nextArticleId =
    articles.reduce((maxId, a) => Math.max(maxId, a.id), 0) + 1
  let nextFetchRunId = 1
  let nextSaranId = 1

  const repo: CronRepository = {
    async listPersonas() {
      return [...personas]
    },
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
    async listPendingSaranArticleIds(limit) {
      return articles
        .filter((a) => a.saranStatus === 'pending')
        .sort((a, b) => {
          const timeDiff = b.collectedAt.getTime() - a.collectedAt.getTime()
          return timeDiff !== 0 ? timeDiff : b.id - a.id
        })
        .slice(0, limit)
        .map((a) => a.id)
    },
    async findArticleForSaran(articleId) {
      const found = articles.find((a) => a.id === articleId)
      return found ? { ...found } : null
    },
    async listPendingArticleIds() {
      return articles
        .filter((a) => a.saranStatus === 'pending')
        .sort((a, b) => a.id - b.id)
        .map((a) => a.id)
    },
    async saveCompletedSaran({ articleId, items, processedAt }) {
      const article = articles.find((a) => a.id === articleId)
      if (!article) throw new Error('Article missing')
      for (let i = saranRows.length - 1; i >= 0; i -= 1) {
        if (saranRows[i].articleId === articleId) {
          saranRows.splice(i, 1)
        }
      }
      const inserted: SaranItemDto[] = items.map((item) => ({
        id: nextSaranId++,
        articleId,
        masalah: item.masalah,
        saran: item.saran,
        buktiKutipan: item.buktiKutipan,
        persona: item.persona,
        createdAt: processedAt,
      }))
      saranRows.push(...inserted)
      article.saranStatus = 'completed'
      article.saranError = null
      article.saranProcessedAt = processedAt
      return inserted
    },
    async markArticleSaranStatus({
      articleId,
      status,
      error,
      processedAt,
    }: {
      articleId: number
      status: SaranStatus
      error: string | null
      processedAt: Date | null
    }) {
      const article = articles.find((a) => a.id === articleId)
      if (!article) return
      article.saranStatus = status
      article.saranError = error
      article.saranProcessedAt = processedAt
    },
  }

  return { repo, feeds, articles, fetchRuns, saranRows }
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

    expect(summary).toMatchObject({
      ok: true,
      totalActiveFeeds: 0,
      succeededCount: 0,
      failedCount: 0,
      addedCount: 0,
      skippedCount: 0,
      results: [],
      saran: {
        attemptedCount: 0,
        completedCount: 0,
        noProblemCount: 0,
        errorCount: 0,
        generatedSaranCount: 0,
      },
    })
    expect(fetchRuns).toHaveLength(0)
  })

  it('processes a bounded batch of pending Articles after collecting active Feeds and includes Saran counts in the summary', async () => {
    const feed = makeFeed({
      id: 1,
      url: 'https://example.com/news.xml',
      title: 'News Feed',
    })
    const completedArticle = makeArticle({
      id: 1,
      externalId: 'existing-completed',
      title: 'Already Completed',
      url: 'https://example.com/articles/existing-completed',
      saranStatus: 'completed',
      saranProcessedAt: new Date('2026-01-01T00:00:00.000Z'),
    })
    const noProblemArticle = makeArticle({
      id: 2,
      externalId: 'existing-no-problem',
      title: 'Already No Problem',
      url: 'https://example.com/articles/existing-no-problem',
      saranStatus: 'no_problem',
      saranProcessedAt: new Date('2026-01-01T00:00:00.000Z'),
    })
    const errorArticle = makeArticle({
      id: 3,
      externalId: 'existing-error',
      title: 'Existing Error',
      url: 'https://example.com/articles/existing-error',
      saranStatus: 'error',
      saranError: 'Previous failure',
      saranProcessedAt: new Date('2026-01-01T00:00:00.000Z'),
    })

    const { repo, articles, saranRows } = createInMemoryCronRepo(
      [feed],
      [completedArticle, noProblemArticle, errorArticle],
    )

    const articleBodyText =
      'Warga desa mengeluhkan jalan rusak parah sejak enam bulan terakhir sehingga menghambat aktivitas ekonomi dan akses sekolah anak-anak setiap hari.'

    const itemsXml = Array.from({ length: 7 }, (_, i) => {
      const num = i + 1
      return `
        <item>
          <guid>new-item-${num}</guid>
          <title>Berita Jalan Rusak ${num}</title>
          <link>https://example.com/articles/new-${num}</link>
          <description>${articleBodyText}</description>
        </item>`
    }).join('')

    const mockFetch: FetchLike = async (input) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url.includes('news.xml')) {
        return new Response(
          `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>News Feed</title>${itemsXml}</channel></rss>`,
          { status: 200, headers: { 'Content-Type': 'application/rss+xml' } },
        )
      }
      return new Response(
        `<html><body><p>${articleBodyText} Pemerintah daerah diminta segera melakukan perbaikan.</p></body></html>`,
        { status: 200, headers: { 'Content-Type': 'text/html' } },
      )
    }

    const generateSaran = vi.fn<GenerateSaranFn>(async () => ({
      saran_list: [
        {
          masalah: 'Jalan desa mengalami kerusakan parah selama enam bulan.',
          saran: 'Pemda sebaiknya segera memperbaiki jalan desa tersebut.',
          bukti_kutipan: 'jalan rusak parah sejak enam bulan terakhir',
        },
      ],
    }))

    const res = await handleCronFetchRequest(
      new Request('https://example.com/api/cron/fetch', {
        headers: { Authorization: 'Bearer cron-secret-123' },
      }),
      {
        repo,
        fetch: mockFetch,
        generateSaran,
        cronSecret: 'cron-secret-123',
      },
    )

    expect(res.status).toBe(200)
    const body = (await res.json()) as {
      ok: boolean
      addedCount: number
      saran: {
        attemptedCount: number
        completedCount: number
        noProblemCount: number
        errorCount: number
        generatedSaranCount: number
        stoppedReason: string
      }
    }

    expect(DEFAULT_CRON_SARAN_BATCH_LIMIT).toBeGreaterThanOrEqual(3)
    expect(DEFAULT_CRON_SARAN_BATCH_LIMIT).toBeLessThanOrEqual(5)
    expect(body.ok).toBe(true)
    expect(body.addedCount).toBe(7)
    expect(body.saran).toEqual({
      attemptedCount: DEFAULT_CRON_SARAN_BATCH_LIMIT,
      completedCount: DEFAULT_CRON_SARAN_BATCH_LIMIT,
      noProblemCount: 0,
      errorCount: 0,
      generatedSaranCount: DEFAULT_CRON_SARAN_BATCH_LIMIT,
      stoppedReason: 'completed',
    })
    expect(generateSaran).toHaveBeenCalledTimes(DEFAULT_CRON_SARAN_BATCH_LIMIT)
    expect(saranRows).toHaveLength(DEFAULT_CRON_SARAN_BATCH_LIMIT)
    expect(articles.filter((a) => a.saranStatus === 'pending')).toHaveLength(
      7 - DEFAULT_CRON_SARAN_BATCH_LIMIT,
    )
    expect(
      articles.find((a) => a.id === completedArticle.id)?.saranStatus,
    ).toBe('completed')
    expect(
      articles.find((a) => a.id === noProblemArticle.id)?.saranStatus,
    ).toBe('no_problem')
    expect(articles.find((a) => a.id === errorArticle.id)?.saranStatus).toBe(
      'error',
    )
  })

  it('stops cleanly on 429 RESOURCE_EXHAUSTED, leaving remaining Articles as pending and returning HTTP 200', async () => {
    const feed = makeFeed({
      id: 1,
      url: 'https://example.com/feed.xml',
      title: 'Feed 1',
    })
    const articleText =
      'Warga desa mengeluhkan jalan rusak parah sejak enam bulan terakhir sehingga menghambat aktivitas ekonomi dan akses sekolah anak-anak setiap hari.'
    const pendingArticles = [1, 2, 3, 4].map((id) =>
      makeArticle({
        id,
        externalId: `pending-${id}`,
        title: `Pending ${id}`,
        url: `https://example.com/articles/${id}`,
        contentText: articleText,
        collectedAt: new Date(`2026-01-01T00:0${id}:00.000Z`),
        saranStatus: 'pending',
      }),
    )

    const { repo, articles } = createInMemoryCronRepo([feed], pendingArticles)

    const mockFetch: FetchLike = async (input) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url.includes('feed.xml')) {
        return new Response(
          `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Feed 1</title></channel></rss>`,
          { status: 200 },
        )
      }
      return new Response(`<p>${articleText}</p>`, { status: 200 })
    }

    let callCount = 0
    const generateSaran = vi.fn<GenerateSaranFn>(async () => {
      callCount++
      if (callCount === 1) {
        return {
          saran_list: [
            {
              masalah: 'Jalan desa mengalami kerusakan parah.',
              saran: 'Pemda perlu memperbaiki jalan desa segera.',
              bukti_kutipan: 'jalan rusak parah sejak enam bulan terakhir',
            },
          ],
        }
      }
      if (callCount === 2) {
        return { saran_list: [] }
      }
      throw new Error('429 RESOURCE_EXHAUSTED: quota exceeded')
    })

    const res = await handleCronFetchRequest(
      new Request('https://example.com/api/cron/fetch', {
        headers: { Authorization: 'Bearer cron-secret-123' },
      }),
      {
        repo,
        fetch: mockFetch,
        generateSaran,
        cronSecret: 'cron-secret-123',
      },
    )

    expect(res.status).toBe(200)
    const body = (await res.json()) as {
      ok: boolean
      saran: {
        attemptedCount: number
        completedCount: number
        noProblemCount: number
        errorCount: number
        generatedSaranCount: number
        stoppedReason: string
      }
    }

    expect(body.ok).toBe(true)
    expect(body.saran).toEqual({
      attemptedCount: 3,
      completedCount: 1,
      noProblemCount: 1,
      errorCount: 0,
      generatedSaranCount: 1,
      stoppedReason: 'rate_limited',
    })
    expect(generateSaran).toHaveBeenCalledTimes(3)
    expect(articles.find((a) => a.id === 4)?.saranStatus).toBe('completed')
    expect(articles.find((a) => a.id === 3)?.saranStatus).toBe('no_problem')
    expect(articles.find((a) => a.id === 2)?.saranStatus).toBe('pending')
    expect(articles.find((a) => a.id === 1)?.saranStatus).toBe('pending')
  })

  it('stops cleanly on time-budget exhaustion, leaving remaining Articles as pending and returning HTTP 200', async () => {
    const feed = makeFeed({
      id: 1,
      url: 'https://example.com/feed.xml',
      title: 'Feed 1',
    })
    const articleText =
      'Warga desa mengeluhkan jalan rusak parah sejak enam bulan terakhir sehingga menghambat aktivitas ekonomi dan akses sekolah anak-anak setiap hari.'
    const pendingArticles = [1, 2, 3].map((id) =>
      makeArticle({
        id,
        externalId: `budget-${id}`,
        title: `Budget ${id}`,
        url: `https://example.com/articles/budget-${id}`,
        contentText: articleText,
        collectedAt: new Date(`2026-01-01T00:0${id}:00.000Z`),
        saranStatus: 'pending',
      }),
    )

    const { repo, articles } = createInMemoryCronRepo([feed], pendingArticles)

    const mockFetch: FetchLike = async (input) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url.includes('feed.xml')) {
        return new Response(
          `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Feed 1</title></channel></rss>`,
          { status: 200 },
        )
      }
      return new Response(`<p>${articleText}</p>`, { status: 200 })
    }

    let currentMs = 1_000_000
    const now = () => new Date(currentMs)

    const generateSaran = vi.fn<GenerateSaranFn>(async () => {
      currentMs += 30
      return {
        saran_list: [
          {
            masalah: 'Jalan desa rusak parah.',
            saran: 'Segera perbaiki jalan desa.',
            bukti_kutipan: 'jalan rusak parah sejak enam bulan terakhir',
          },
        ],
      }
    })

    const res = await handleCronFetchRequest(
      new Request('https://example.com/api/cron/fetch', {
        headers: { Authorization: 'Bearer cron-secret-123' },
      }),
      {
        repo,
        fetch: mockFetch,
        generateSaran,
        now,
        saranTimeBudgetMs: 50,
        cronSecret: 'cron-secret-123',
      },
    )

    expect(res.status).toBe(200)
    const body = (await res.json()) as {
      ok: boolean
      saran: {
        attemptedCount: number
        completedCount: number
        noProblemCount: number
        errorCount: number
        generatedSaranCount: number
        stoppedReason: string
      }
    }

    expect(body.ok).toBe(true)
    expect(body.saran).toEqual({
      attemptedCount: 2,
      completedCount: 2,
      noProblemCount: 0,
      errorCount: 0,
      generatedSaranCount: 2,
      stoppedReason: 'time_budget',
    })
    expect(generateSaran).toHaveBeenCalledTimes(2)
    expect(articles.find((a) => a.id === 1)?.saranStatus).toBe('pending')
  })

  it('isolates non-429 Saran errors per Article without aborting the batch or Feed collection', async () => {
    const feed = makeFeed({
      id: 1,
      url: 'https://example.com/feed.xml',
      title: 'Feed 1',
    })
    const articleText =
      'Warga desa mengeluhkan jalan rusak parah sejak enam bulan terakhir sehingga menghambat aktivitas ekonomi dan akses sekolah anak-anak setiap hari.'
    const pendingArticles = [1, 2].map((id) =>
      makeArticle({
        id,
        externalId: `err-${id}`,
        title: `Err ${id}`,
        url: `https://example.com/articles/err-${id}`,
        contentText: articleText,
        collectedAt: new Date(`2026-01-01T00:0${id}:00.000Z`),
        saranStatus: 'pending',
      }),
    )

    const { repo, articles } = createInMemoryCronRepo([feed], pendingArticles)

    const mockFetch: FetchLike = async (input) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url.includes('feed.xml')) {
        return new Response(
          `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Feed 1</title></channel></rss>`,
          { status: 200 },
        )
      }
      return new Response(`<p>${articleText}</p>`, { status: 200 })
    }

    let callCount = 0
    const generateSaran = vi.fn<GenerateSaranFn>(async () => {
      callCount++
      if (callCount === 1) {
        throw new Error('Upstream 500 Internal Server Error')
      }
      return {
        saran_list: [
          {
            masalah: 'Jalan desa rusak parah.',
            saran: 'Segera perbaiki jalan desa.',
            bukti_kutipan: 'jalan rusak parah sejak enam bulan terakhir',
          },
        ],
      }
    })

    const summary = await runCronFetch({
      repo,
      fetch: mockFetch,
      generateSaran,
    })

    expect(summary.ok).toBe(true)
    expect(summary.saran).toEqual({
      attemptedCount: 2,
      completedCount: 1,
      noProblemCount: 0,
      errorCount: 1,
      generatedSaranCount: 1,
      stoppedReason: 'completed',
    })
    expect(articles.find((a) => a.id === 2)?.saranStatus).toBe('error')
    expect(articles.find((a) => a.id === 1)?.saranStatus).toBe('completed')
  })

  it('continues processing subsequent pending Articles on 503 UNAVAILABLE without incrementing errorCount and leaves affected Article pending', async () => {
    const feed = makeFeed({
      id: 1,
      url: 'https://example.com/feed.xml',
      title: 'Feed 1',
    })
    const articleText =
      'Warga desa mengeluhkan jalan rusak parah sejak enam bulan terakhir sehingga menghambat aktivitas ekonomi dan akses sekolah anak-anak setiap hari.'
    const pendingArticles = [1, 2, 3].map((id) =>
      makeArticle({
        id,
        externalId: `unavail-${id}`,
        title: `Unavail ${id}`,
        url: `https://example.com/articles/unavail-${id}`,
        contentText: articleText,
        collectedAt: new Date(`2026-01-01T00:0${id}:00.000Z`),
        saranStatus: 'pending',
      }),
    )

    const { repo, articles } = createInMemoryCronRepo([feed], pendingArticles)

    const mockFetch: FetchLike = async (input) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url.includes('feed.xml')) {
        return new Response(
          `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Feed 1</title></channel></rss>`,
          { status: 200 },
        )
      }
      return new Response(`<p>${articleText}</p>`, { status: 200 })
    }

    let callCount = 0
    const generateSaran = vi.fn<GenerateSaranFn>(async () => {
      callCount++
      if (callCount === 1) {
        throw new Error('503 UNAVAILABLE: model overloaded')
      }
      return {
        saran_list: [
          {
            masalah: 'Jalan desa rusak parah.',
            saran: 'Segera perbaiki jalan desa.',
            bukti_kutipan: 'jalan rusak parah sejak enam bulan terakhir',
          },
        ],
      }
    })

    const summary = await runCronFetch({
      repo,
      fetch: mockFetch,
      generateSaran,
    })

    expect(summary.ok).toBe(true)
    expect(summary.saran).toEqual({
      attemptedCount: 3,
      completedCount: 2,
      noProblemCount: 0,
      errorCount: 0,
      generatedSaranCount: 2,
      stoppedReason: 'completed',
    })
    expect(generateSaran).toHaveBeenCalledTimes(3)
    expect(articles.find((a) => a.id === 3)).toMatchObject({
      saranStatus: 'pending',
      saranError: null,
      saranProcessedAt: null,
    })
    expect(articles.find((a) => a.id === 2)?.saranStatus).toBe('completed')
    expect(articles.find((a) => a.id === 1)?.saranStatus).toBe('completed')
  })

  it('logs the actionable empty-catalog message when cron Saran generation fails validation', async () => {
    const articleText =
      'Warga desa mengeluhkan jalan rusak parah sejak enam bulan terakhir sehingga menghambat aktivitas ekonomi dan akses sekolah anak-anak setiap hari.'
    const pendingArticle = makeArticle({
      id: 1,
      externalId: 'no-personas-1',
      contentText: articleText,
      saranStatus: 'pending',
    })
    const { repo, articles } = createInMemoryCronRepo([], [pendingArticle], [])
    const generateSaran = vi.fn<GenerateSaranFn>()
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

    try {
      const summary = await runCronFetch({ repo, generateSaran })

      expect(summary.saran).toEqual({
        attemptedCount: 1,
        completedCount: 0,
        noProblemCount: 0,
        errorCount: 1,
        generatedSaranCount: 0,
        stoppedReason: 'completed',
      })
      expect(generateSaran).not.toHaveBeenCalled()
      expect(articles[0]?.saranStatus).toBe('pending')
      expect(warnSpy).toHaveBeenCalledWith(
        '[cron] Saran generation failed:',
        'No Personas are configured. Add at least one Persona on /personas before generating Saran.',
      )
    } finally {
      warnSpy.mockRestore()
    }
  })

  it('skips Saran generation when saranBatchLimit is 0 and returns stoppedReason completed', async () => {
    const pendingArticle = makeArticle({
      id: 1,
      externalId: 'limit-zero-1',
      saranStatus: 'pending',
    })
    const { repo, articles } = createInMemoryCronRepo([], [pendingArticle])
    const generateSaran = vi.fn<GenerateSaranFn>()

    const summary = await runCronFetch({
      repo,
      generateSaran,
      saranBatchLimit: 0,
    })

    expect(summary.saran).toEqual({
      attemptedCount: 0,
      completedCount: 0,
      noProblemCount: 0,
      errorCount: 0,
      generatedSaranCount: 0,
      stoppedReason: 'completed',
    })
    expect(generateSaran).not.toHaveBeenCalled()
    expect(articles[0]?.saranStatus).toBe('pending')
  })

  it('returns stoppedReason missing_api_key when GEMINI_API_KEY and generateSaran are absent', async () => {
    const prevApiKey = process.env.GEMINI_API_KEY
    delete process.env.GEMINI_API_KEY
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const pendingArticle = makeArticle({
        id: 1,
        externalId: 'missing-key-1',
        saranStatus: 'pending',
      })
      const { repo, articles } = createInMemoryCronRepo([], [pendingArticle])

      const summary = await runCronFetch({ repo })

      expect(summary.saran).toEqual({
        attemptedCount: 0,
        completedCount: 0,
        noProblemCount: 0,
        errorCount: 0,
        generatedSaranCount: 0,
        stoppedReason: 'missing_api_key',
      })
      expect(articles[0]?.saranStatus).toBe('pending')
      expect(warnSpy).toHaveBeenCalledWith(
        '[cron] Skipping Saran generation: GEMINI_API_KEY is not set',
      )
    } finally {
      warnSpy.mockRestore()
      if (prevApiKey !== undefined) {
        process.env.GEMINI_API_KEY = prevApiKey
      }
    }
  })
})
