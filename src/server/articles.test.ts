import { describe, expect, it } from 'vitest'
import type { Article, Feed } from '@/db/schema'
import {
  ARTICLE_PAGE_SIZE,
  ArticleNotFoundError,
  ArticleValidationError,
  getArticleById,
  listArticles,
  type ArticleDetail,
  type ArticleListItem,
  type ArticleQuery,
  type ArticlesRepository,
} from './articles-core'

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
  const published = new Date('2026-01-10T12:00:00.000Z')
  return {
    id: 1,
    feedId: 1,
    externalId: 'ext-1',
    title: 'Sample Article',
    url: 'https://example.com/articles/1',
    author: 'Alice',
    contentHtml: '<p>Hello <strong>world</strong></p>',
    contentText: 'Hello world',
    publishedAt: published,
    collectedAt: new Date('2026-01-10T12:05:00.000Z'),
    saranStatus: 'pending',
    saranError: null,
    saranProcessedAt: null,
    ...overrides,
  }
}

function createInMemoryArticlesRepo(
  initialArticles: Article[] = [],
  initialFeeds: Feed[] = [makeFeed()],
): ArticlesRepository {
  const feedMap = new Map<number, Feed>(initialFeeds.map((f) => [f.id, f]))

  function toListItem(article: Article): ArticleListItem {
    return {
      id: article.id,
      feedId: article.feedId,
      feedTitle: feedMap.get(article.feedId)?.title ?? 'Unknown Feed',
      externalId: article.externalId,
      title: article.title,
      url: article.url,
      author: article.author,
      contentText: article.contentText,
      publishedAt: article.publishedAt,
      collectedAt: article.collectedAt,
      saranStatus: article.saranStatus,
    }
  }

  function toDetail(article: Article): ArticleDetail {
    return {
      ...toListItem(article),
      contentHtml: article.contentHtml,
      saranError: article.saranError,
      saranProcessedAt: article.saranProcessedAt,
      saran: [],
    }
  }

  return {
    async listArticles(query: ArticleQuery) {
      let rows = [...initialArticles]

      if (query.feedId !== undefined) {
        rows = rows.filter((a) => a.feedId === query.feedId)
      }

      if (query.saranStatus !== undefined) {
        rows = rows.filter((a) => a.saranStatus === query.saranStatus)
      }

      if (query.query !== undefined) {
        const needle = query.query.toLowerCase()
        rows = rows.filter(
          (a) =>
            a.title.toLowerCase().includes(needle) ||
            (a.contentText?.toLowerCase().includes(needle) ?? false) ||
            (a.author?.toLowerCase().includes(needle) ?? false),
        )
      }

      if (query.from !== undefined) {
        const fromMs = query.from.getTime()
        rows = rows.filter((a) => {
          const date =
            query.sortBy === 'collectedAt'
              ? a.collectedAt
              : (a.publishedAt ?? a.collectedAt)
          return date.getTime() >= fromMs
        })
      }

      if (query.to !== undefined) {
        const toMs = query.to.getTime()
        rows = rows.filter((a) => {
          const date =
            query.sortBy === 'collectedAt'
              ? a.collectedAt
              : (a.publishedAt ?? a.collectedAt)
          return date.getTime() <= toMs
        })
      }

      rows.sort((a, b) => {
        const aTime =
          query.sortBy === 'collectedAt'
            ? a.collectedAt.getTime()
            : (a.publishedAt ?? a.collectedAt).getTime()
        const bTime =
          query.sortBy === 'collectedAt'
            ? b.collectedAt.getTime()
            : (b.publishedAt ?? b.collectedAt).getTime()

        const cmp = query.sortOrder === 'asc' ? aTime - bTime : bTime - aTime
        if (cmp !== 0) return cmp
        return query.sortOrder === 'asc' ? a.id - b.id : b.id - a.id
      })

      const totalCount = rows.length
      const offset = (query.page - 1) * query.pageSize
      const items = rows.slice(offset, offset + query.pageSize).map(toListItem)

      return { items, totalCount }
    },

    async findArticleById(id: number) {
      const found = initialArticles.find((a) => a.id === id)
      return found ? toDetail(found) : null
    },
  }
}

describe('listArticles', () => {
  it('paginates Articles at 25 per page with totalCount and page metadata', async () => {
    const sampleArticles = Array.from({ length: 30 }, (_, index) => {
      const id = index + 1
      const day = String(id).padStart(2, '0')
      return makeArticle({
        id,
        externalId: `ext-${id}`,
        title: `Article ${id}`,
        publishedAt: new Date(`2026-01-${day}T12:00:00.000Z`),
        collectedAt: new Date(`2026-01-${day}T12:05:00.000Z`),
      })
    })
    const repo = createInMemoryArticlesRepo(sampleArticles)

    const page1 = await listArticles({}, { repo })
    expect(page1.pageSize).toBe(ARTICLE_PAGE_SIZE)
    expect(page1.pageSize).toBe(25)
    expect(page1.page).toBe(1)
    expect(page1.totalCount).toBe(30)
    expect(page1.totalPages).toBe(2)
    expect(page1.items).toHaveLength(25)
    expect(page1.items[0]?.id).toBe(30)

    const page2 = await listArticles({ page: 2 }, { repo })
    expect(page2.page).toBe(2)
    expect(page2.totalCount).toBe(30)
    expect(page2.totalPages).toBe(2)
    expect(page2.items).toHaveLength(5)
    expect(page2.items[0]?.id).toBe(5)
    expect(page2.items[4]?.id).toBe(1)
  })

  it('searches across Article title, contentText, and author', async () => {
    const repo = createInMemoryArticlesRepo([
      makeArticle({
        id: 1,
        externalId: 'ext-1',
        title: 'Drizzle ORM Guide',
        contentText: 'Database migrations in Postgres.',
        author: 'Alice',
      }),
      makeArticle({
        id: 2,
        externalId: 'ext-2',
        title: 'TanStack Start Overview',
        contentText: 'Server functions with drizzle support.',
        author: 'Bob',
      }),
      makeArticle({
        id: 3,
        externalId: 'ext-3',
        title: 'CSS Layout Notes',
        contentText: 'Grid and flexbox patterns.',
        author: 'Dr. Drizzle',
      }),
      makeArticle({
        id: 4,
        externalId: 'ext-4',
        title: 'Unrelated Post',
        contentText: 'Nothing matching here.',
        author: 'Charlie',
      }),
    ])

    const matched = await listArticles({ query: '  drizzle  ' }, { repo })
    expect(matched.totalCount).toBe(3)
    expect(matched.items.map((item) => item.id).sort()).toEqual([1, 2, 3])

    const blankQuery = await listArticles({ query: '   ' }, { repo })
    expect(blankQuery.totalCount).toBe(4)
  })

  it('filters by feedId and date range (from / to)', async () => {
    const repo = createInMemoryArticlesRepo(
      [
        makeArticle({
          id: 1,
          feedId: 1,
          externalId: 'ext-1',
          publishedAt: new Date('2026-01-05T00:00:00.000Z'),
        }),
        makeArticle({
          id: 2,
          feedId: 1,
          externalId: 'ext-2',
          publishedAt: new Date('2026-01-15T00:00:00.000Z'),
        }),
        makeArticle({
          id: 3,
          feedId: 2,
          externalId: 'ext-3',
          publishedAt: new Date('2026-01-15T00:00:00.000Z'),
        }),
        makeArticle({
          id: 4,
          feedId: 1,
          externalId: 'ext-4',
          publishedAt: new Date('2026-01-25T00:00:00.000Z'),
        }),
      ],
      [
        makeFeed({ id: 1, title: 'Feed One' }),
        makeFeed({ id: 2, title: 'Feed Two' }),
      ],
    )

    const result = await listArticles(
      {
        feedId: 1,
        from: '2026-01-10T00:00:00.000Z',
        to: '2026-01-20T00:00:00.000Z',
      },
      { repo },
    )

    expect(result.totalCount).toBe(1)
    expect(result.items[0]?.id).toBe(2)
    expect(result.items[0]?.feedTitle).toBe('Feed One')
  })

  it('filters by saranStatus (all, pending, completed, no_problem, error)', async () => {
    const repo = createInMemoryArticlesRepo([
      makeArticle({ id: 1, externalId: 'ext-1', saranStatus: 'pending' }),
      makeArticle({ id: 2, externalId: 'ext-2', saranStatus: 'completed' }),
      makeArticle({ id: 3, externalId: 'ext-3', saranStatus: 'no_problem' }),
      makeArticle({ id: 4, externalId: 'ext-4', saranStatus: 'error' }),
    ])

    const allResult = await listArticles({ saranStatus: 'all' }, { repo })
    expect(allResult.totalCount).toBe(4)

    for (const status of ['pending', 'completed', 'no_problem', 'error'] as const) {
      const filtered = await listArticles({ saranStatus: status }, { repo })
      expect(filtered.totalCount).toBe(1)
      expect(filtered.items[0]?.saranStatus).toBe(status)
    }
  })

  it('interprets YYYY-MM-DD date-only from/to filters as GMT+8 calendar day boundaries', async () => {
    const repo = createInMemoryArticlesRepo(
      [
        makeArticle({
          id: 1,
          feedId: 1,
          publishedAt: new Date('2026-01-09T15:59:59.999Z'), // 2026-01-09 23:59:59.999 GMT+8
        }),
        makeArticle({
          id: 2,
          feedId: 1,
          publishedAt: new Date('2026-01-09T16:00:00.000Z'), // 2026-01-10 00:00:00.000 GMT+8
        }),
        makeArticle({
          id: 3,
          feedId: 1,
          publishedAt: new Date('2026-01-10T15:59:59.999Z'), // 2026-01-10 23:59:59.999 GMT+8
        }),
        makeArticle({
          id: 4,
          feedId: 1,
          publishedAt: new Date('2026-01-10T16:00:00.000Z'), // 2026-01-11 00:00:00.000 GMT+8
        }),
      ],
      [makeFeed({ id: 1, title: 'Feed One' })],
    )

    const result = await listArticles(
      { from: '2026-01-10', to: '2026-01-10' },
      { repo },
    )

    expect(result.totalCount).toBe(2)
    expect(result.items.map((item) => item.id)).toEqual([3, 2])
  })

  it('sorts by publishedAt or collectedAt in ascending or descending order', async () => {
    const repo = createInMemoryArticlesRepo([
      makeArticle({
        id: 1,
        externalId: 'ext-1',
        publishedAt: new Date('2026-01-20T00:00:00.000Z'),
        collectedAt: new Date('2026-01-01T00:00:00.000Z'),
      }),
      makeArticle({
        id: 2,
        externalId: 'ext-2',
        publishedAt: new Date('2026-01-10T00:00:00.000Z'),
        collectedAt: new Date('2026-01-03T00:00:00.000Z'),
      }),
      makeArticle({
        id: 3,
        externalId: 'ext-3',
        publishedAt: null,
        collectedAt: new Date('2026-01-15T00:00:00.000Z'),
      }),
    ])

    const byPublishedAsc = await listArticles(
      { sortBy: 'publishedAt', sortOrder: 'asc' },
      { repo },
    )
    expect(byPublishedAsc.items.map((a) => a.id)).toEqual([2, 3, 1])

    const byCollectedDesc = await listArticles(
      { sortBy: 'collectedAt', sortOrder: 'desc' },
      { repo },
    )
    expect(byCollectedDesc.items.map((a) => a.id)).toEqual([3, 2, 1])
  })

  it('rejects invalid query parameters with ArticleValidationError', async () => {
    const repo = createInMemoryArticlesRepo()

    await expect(listArticles({ page: 0 }, { repo })).rejects.toBeInstanceOf(
      ArticleValidationError,
    )
    await expect(listArticles({ feedId: -1 }, { repo })).rejects.toBeInstanceOf(
      ArticleValidationError,
    )
    await expect(
      listArticles({ saranStatus: 'invalid' as never }, { repo }),
    ).rejects.toBeInstanceOf(ArticleValidationError)
    await expect(
      listArticles({ from: 'not-a-date' }, { repo }),
    ).rejects.toBeInstanceOf(ArticleValidationError)
    await expect(
      listArticles(
        {
          from: '2026-02-01T00:00:00.000Z',
          to: '2026-01-01T00:00:00.000Z',
        },
        { repo },
      ),
    ).rejects.toBeInstanceOf(ArticleValidationError)
  })
})

describe('getArticleById', () => {
  it('returns the full Article detail including sanitized HTML and feedTitle', async () => {
    const repo = createInMemoryArticlesRepo(
      [
        makeArticle({
          id: 42,
          feedId: 7,
          title: 'Deep Dive',
          contentHtml: '<p>Full <em>sanitized</em> HTML</p>',
          contentText: 'Full sanitized HTML',
        }),
      ],
      [makeFeed({ id: 7, title: 'Tech Blog' })],
    )

    const detail = await getArticleById({ id: 42 }, { repo })
    expect(detail.id).toBe(42)
    expect(detail.feedTitle).toBe('Tech Blog')
    expect(detail.contentHtml).toBe('<p>Full <em>sanitized</em> HTML</p>')
  })

  it('throws ArticleNotFoundError when Article does not exist', async () => {
    const repo = createInMemoryArticlesRepo()
    await expect(getArticleById({ id: 999 }, { repo })).rejects.toBeInstanceOf(
      ArticleNotFoundError,
    )
  })

  it('throws ArticleValidationError when id is invalid', async () => {
    const repo = createInMemoryArticlesRepo()
    await expect(getArticleById({ id: 0 }, { repo })).rejects.toBeInstanceOf(
      ArticleValidationError,
    )
  })
})
