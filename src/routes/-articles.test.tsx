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
import type {
  ArticleDetail,
  ArticleListItem,
  ListArticlesResult,
} from '@/server/articles'

const mockListArticlesFn = vi.fn()
const mockGetArticleFn = vi.fn()
const mockListFeedsFn = vi.fn()

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (opts: Record<string, unknown>) => opts,
}))

vi.mock('@/server/articles', () => ({
  listArticlesFn: (args: unknown) => mockListArticlesFn(args),
  getArticleFn: (args: unknown) => mockGetArticleFn(args),
}))

vi.mock('@/server/feeds', () => ({
  listFeedsFn: () => mockListFeedsFn(),
}))

import { ArticlesPage } from './articles'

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

function makeArticle(
  overrides: Partial<ArticleListItem> = {},
): ArticleListItem {
  return {
    id: 1,
    feedId: 1,
    feedTitle: 'Example Tech Blog',
    externalId: 'guid-1',
    title: 'Introducing Drizzle ORM Workflows',
    url: 'https://example.com/articles/drizzle-workflows',
    author: 'Ada Lovelace',
    contentText: 'A deep dive into type-safe SQL queries on Neon Postgres.',
    publishedAt: new Date('2026-03-15T12:00:00.000Z'),
    collectedAt: new Date('2026-03-15T13:00:00.000Z'),
    ...overrides,
  }
}

function makeListResult(
  items: ArticleListItem[],
  overrides: Partial<ListArticlesResult> = {},
): ListArticlesResult {
  return {
    items,
    totalCount: items.length,
    page: 1,
    pageSize: 25,
    totalPages: items.length === 0 ? 0 : 1,
    ...overrides,
  }
}

describe('ArticlesPage', () => {
  beforeEach(() => {
    mockListArticlesFn.mockReset()
    mockGetArticleFn.mockReset()
    mockListFeedsFn.mockReset()
  })

  afterEach(() => {
    cleanup()
  })

  it('displays Article rows with title, Feed name, author when present, published date, and plain-text excerpt', () => {
    const articles = [
      makeArticle({
        id: 1,
        title: 'Introducing Drizzle ORM Workflows',
        feedTitle: 'Example Tech Blog',
        author: 'Ada Lovelace',
        publishedAt: new Date('2026-03-15T12:00:00.000Z'),
        contentText: 'A deep dive into type-safe SQL queries on Neon Postgres.',
      }),
      makeArticle({
        id: 2,
        feedId: 2,
        feedTitle: 'Systems Weekly',
        title: 'Zero-Downtime Migrations',
        author: null,
        publishedAt: new Date('2026-03-14T09:00:00.000Z'),
        contentText: 'How to evolve schemas safely in production.',
      }),
    ]

    render(
      <ArticlesPage
        initialArticles={makeListResult(articles)}
        initialFeeds={[
          makeFeed({ id: 1, title: 'Example Tech Blog' }),
          makeFeed({ id: 2, title: 'Systems Weekly' }),
        ]}
      />,
    )

    expect(
      screen.getByText('Introducing Drizzle ORM Workflows'),
    ).toBeInTheDocument()
    expect(screen.getAllByText('Example Tech Blog').length).toBeGreaterThan(0)
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument()
    expect(screen.getByText(/2026-03-15/)).toBeInTheDocument()
    expect(
      screen.getByText(
        'A deep dive into type-safe SQL queries on Neon Postgres.',
      ),
    ).toBeInTheDocument()

    expect(screen.getByText('Zero-Downtime Migrations')).toBeInTheDocument()
    expect(screen.getAllByText('Systems Weekly').length).toBeGreaterThan(0)
    expect(screen.getByText(/2026-03-14/)).toBeInTheDocument()
    expect(
      screen.getByText('How to evolve schemas safely in production.'),
    ).toBeInTheDocument()
  })

  it('displays an empty state when no Articles match', () => {
    render(
      <ArticlesPage
        initialArticles={makeListResult([])}
        initialFeeds={[makeFeed()]}
      />,
    )

    expect(screen.getByText(/no articles found/i)).toBeInTheDocument()
  })

  it('searches Articles by keyword and updates the displayed list', async () => {
    const initial = makeListResult([
      makeArticle({ id: 1, title: 'General News' }),
    ])
    const filtered = makeListResult([
      makeArticle({
        id: 2,
        title: 'Drizzle Migrations Guide',
        contentText: 'Using Drizzle with Neon Postgres.',
      }),
    ])
    mockListArticlesFn.mockResolvedValue(filtered)

    render(
      <ArticlesPage
        initialArticles={initial}
        initialFeeds={[makeFeed()]}
      />,
    )

    const searchInput = screen.getByLabelText(/search articles/i)
    fireEvent.change(searchInput, { target: { value: 'drizzle' } })
    fireEvent.submit(searchInput.closest('form')!)

    await waitFor(() => {
      expect(mockListArticlesFn).toHaveBeenCalledWith({
        data: {
          query: 'drizzle',
          feedId: undefined,
          from: undefined,
          to: undefined,
          sortBy: 'publishedAt',
          sortOrder: 'desc',
          page: 1,
        },
      })
    })

    expect(
      await screen.findByText('Drizzle Migrations Guide'),
    ).toBeInTheDocument()
    expect(screen.queryByText('General News')).not.toBeInTheDocument()
  })

  it('filters by Feed, date range, and sort order cleanly', async () => {
    const feeds = [
      makeFeed({ id: 1, title: 'Example Tech Blog' }),
      makeFeed({ id: 2, title: 'Systems Weekly' }),
    ]
    const initial = makeListResult([
      makeArticle({ id: 1, feedId: 1, title: 'Initial Article' }),
    ])
    mockListArticlesFn.mockResolvedValue(
      makeListResult([
        makeArticle({
          id: 9,
          feedId: 2,
          feedTitle: 'Systems Weekly',
          title: 'Filtered Systems Article',
        }),
      ]),
    )

    render(<ArticlesPage initialArticles={initial} initialFeeds={feeds} />)

    fireEvent.change(screen.getByLabelText(/feed/i), {
      target: { value: '2' },
    })

    await waitFor(() => {
      expect(mockListArticlesFn).toHaveBeenLastCalledWith({
        data: {
          query: undefined,
          feedId: 2,
          from: undefined,
          to: undefined,
          sortBy: 'publishedAt',
          sortOrder: 'desc',
          page: 1,
        },
      })
    })

    fireEvent.change(screen.getByLabelText(/from date/i), {
      target: { value: '2026-03-01' },
    })

    await waitFor(() => {
      expect(mockListArticlesFn).toHaveBeenLastCalledWith({
        data: {
          query: undefined,
          feedId: 2,
          from: '2026-03-01T00:00:00.000Z',
          to: undefined,
          sortBy: 'publishedAt',
          sortOrder: 'desc',
          page: 1,
        },
      })
    })

    fireEvent.change(screen.getByLabelText(/to date/i), {
      target: { value: '2026-03-15' },
    })

    await waitFor(() => {
      expect(mockListArticlesFn).toHaveBeenLastCalledWith({
        data: {
          query: undefined,
          feedId: 2,
          from: '2026-03-01T00:00:00.000Z',
          to: '2026-03-15T23:59:59.999Z',
          sortBy: 'publishedAt',
          sortOrder: 'desc',
          page: 1,
        },
      })
    })

    fireEvent.change(screen.getByLabelText(/sort by/i), {
      target: { value: 'collectedAt' },
    })

    await waitFor(() => {
      expect(mockListArticlesFn).toHaveBeenLastCalledWith({
        data: {
          query: undefined,
          feedId: 2,
          from: '2026-03-01T00:00:00.000Z',
          to: '2026-03-15T23:59:59.999Z',
          sortBy: 'collectedAt',
          sortOrder: 'desc',
          page: 1,
        },
      })
    })

    fireEvent.change(screen.getByLabelText(/sort order/i), {
      target: { value: 'asc' },
    })

    await waitFor(() => {
      expect(mockListArticlesFn).toHaveBeenLastCalledWith({
        data: {
          query: undefined,
          feedId: 2,
          from: '2026-03-01T00:00:00.000Z',
          to: '2026-03-15T23:59:59.999Z',
          sortBy: 'collectedAt',
          sortOrder: 'asc',
          page: 1,
        },
      })
    })

    expect(
      await screen.findByText('Filtered Systems Article'),
    ).toBeInTheDocument()
  })

  it('shows validation error when from date is after to date and resets on clear', async () => {
    mockListArticlesFn.mockResolvedValue(
      makeListResult([makeArticle({ id: 1, title: 'Initial Article' })]),
    )

    render(
      <ArticlesPage
        initialArticles={makeListResult([
          makeArticle({ id: 1, title: 'Initial Article' }),
        ])}
        initialFeeds={[makeFeed()]}
      />,
    )

    fireEvent.change(screen.getByLabelText(/from date/i), {
      target: { value: '2026-03-20' },
    })

    await waitFor(() => {
      expect(mockListArticlesFn).toHaveBeenCalledTimes(1)
    })

    mockListArticlesFn.mockClear()

    fireEvent.change(screen.getByLabelText(/to date/i), {
      target: { value: '2026-03-10' },
    })

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(/from date must be on or before to date/i)
    expect(mockListArticlesFn).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: /clear filters/i }))

    await waitFor(() => {
      expect(mockListArticlesFn).toHaveBeenCalledWith({
        data: {
          query: undefined,
          feedId: undefined,
          from: undefined,
          to: undefined,
          sortBy: 'publishedAt',
          sortOrder: 'desc',
          page: 1,
        },
      })
    })
  })

  it('paginates 25-item pages while preserving active filters and search terms', async () => {
    const feeds = [
      makeFeed({ id: 1, title: 'Example Tech Blog' }),
      makeFeed({ id: 2, title: 'Systems Weekly' }),
    ]
    const page1Items = [makeArticle({ id: 1, title: 'Page 1 Article' })]
    const page2Items = [makeArticle({ id: 26, title: 'Page 2 Article' })]

    mockListArticlesFn
      .mockResolvedValueOnce(
        makeListResult(page1Items, {
          totalCount: 52,
          page: 1,
          pageSize: 25,
          totalPages: 3,
        }),
      )
      .mockResolvedValueOnce(
        makeListResult(page1Items, {
          totalCount: 52,
          page: 1,
          pageSize: 25,
          totalPages: 3,
        }),
      )
      .mockResolvedValueOnce(
        makeListResult(page2Items, {
          totalCount: 52,
          page: 2,
          pageSize: 25,
          totalPages: 3,
        }),
      )
      .mockResolvedValueOnce(
        makeListResult(page1Items, {
          totalCount: 52,
          page: 1,
          pageSize: 25,
          totalPages: 3,
        }),
      )

    render(
      <ArticlesPage
        initialArticles={makeListResult(page1Items, {
          totalCount: 52,
          page: 1,
          pageSize: 25,
          totalPages: 3,
        })}
        initialFeeds={feeds}
      />,
    )

    // Apply search + Feed filter first
    const searchInput = screen.getByLabelText(/search articles/i)
    fireEvent.change(searchInput, { target: { value: 'postgres' } })
    fireEvent.submit(searchInput.closest('form')!)
    fireEvent.change(screen.getByLabelText(/feed/i), {
      target: { value: '2' },
    })

    await waitFor(() => {
      expect(mockListArticlesFn).toHaveBeenCalledWith({
        data: {
          query: 'postgres',
          feedId: 2,
          from: undefined,
          to: undefined,
          sortBy: 'publishedAt',
          sortOrder: 'desc',
          page: 1,
        },
      })
    })

    const prevBtn = screen.getByRole('button', { name: /previous/i })
    const nextBtn = screen.getByRole('button', { name: /next/i })
    expect(prevBtn).toBeDisabled()
    expect(nextBtn).toBeEnabled()
    expect(screen.getByText(/page 1 of 3/i)).toBeInTheDocument()

    fireEvent.click(nextBtn)

    await waitFor(() => {
      expect(mockListArticlesFn).toHaveBeenLastCalledWith({
        data: {
          query: 'postgres',
          feedId: 2,
          from: undefined,
          to: undefined,
          sortBy: 'publishedAt',
          sortOrder: 'desc',
          page: 2,
        },
      })
    })

    expect(await screen.findByText('Page 2 Article')).toBeInTheDocument()
    expect(screen.getByText(/page 2 of 3/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /previous/i })).toBeEnabled()

    fireEvent.click(screen.getByRole('button', { name: /previous/i }))

    await waitFor(() => {
      expect(mockListArticlesFn).toHaveBeenLastCalledWith({
        data: {
          query: 'postgres',
          feedId: 2,
          from: undefined,
          to: undefined,
          sortBy: 'publishedAt',
          sortOrder: 'desc',
          page: 1,
        },
      })
    })
  })

  it('opens a straight-edged detail drawer with sanitized HTML, metadata, and external link without losing filter state', async () => {
    const article = makeArticle({
      id: 42,
      feedId: 1,
      feedTitle: 'Example Tech Blog',
      title: 'Deep Dive into Straight-Edged UI',
      author: 'Grace Hopper',
      url: 'https://example.com/articles/straight-edged-ui',
      publishedAt: new Date('2026-03-15T12:00:00.000Z'),
      collectedAt: new Date('2026-03-15T13:30:00.000Z'),
      contentText: 'Plain text preview of the article.',
    })
    const detail: ArticleDetail = {
      ...article,
      contentHtml:
        '<p>Full <strong>sanitized</strong> HTML body.</p><p>Second paragraph.</p>',
    }

    mockListArticlesFn.mockResolvedValue(makeListResult([article]))
    mockGetArticleFn.mockResolvedValue(detail)

    render(
      <ArticlesPage
        initialArticles={makeListResult([article])}
        initialFeeds={[makeFeed({ id: 1, title: 'Example Tech Blog' })]}
      />,
    )

    // Set a search input value to ensure filter state is preserved
    const searchInput = screen.getByLabelText(
      /search articles/i,
    ) as HTMLInputElement
    fireEvent.change(searchInput, { target: { value: 'straight-edged' } })

    fireEvent.click(
      screen.getByRole('button', {
        name: /deep dive into straight-edged ui/i,
      }),
    )

    await waitFor(() => {
      expect(mockGetArticleFn).toHaveBeenCalledWith({ data: { id: 42 } })
    })

    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveClass('rounded-none')

    const drawer = within(dialog)
    expect(
      drawer.getByRole('heading', { name: 'Deep Dive into Straight-Edged UI' }),
    ).toBeInTheDocument()
    expect(drawer.getByText('Example Tech Blog')).toBeInTheDocument()
    expect(drawer.getByText('Grace Hopper')).toBeInTheDocument()
    expect(drawer.getByText(/2026-03-15 12:00 UTC/)).toBeInTheDocument()
    expect(drawer.getByText(/2026-03-15 13:30 UTC/)).toBeInTheDocument()
    expect(drawer.getByText('sanitized')).toBeInTheDocument()
    expect(drawer.getByText('Second paragraph.')).toBeInTheDocument()

    const externalLink = drawer.getByRole('link', {
      name: /open original article/i,
    })
    expect(externalLink).toHaveAttribute(
      'href',
      'https://example.com/articles/straight-edged-ui',
    )
    expect(externalLink).toHaveAttribute('target', '_blank')
    expect(externalLink).toHaveAttribute('rel', 'noopener noreferrer')

    // Close drawer via Close button
    fireEvent.click(drawer.getByRole('button', { name: /close/i }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    // Filter state preserved and list was not re-fetched
    expect(searchInput.value).toBe('straight-edged')
    expect(mockListArticlesFn).not.toHaveBeenCalled()
  })

  it('closes the detail drawer on Escape and shows error if getArticleFn fails', async () => {
    const article = makeArticle({ id: 77, title: 'Failing Article' })
    mockGetArticleFn.mockRejectedValue(new Error('Article 77 was not found.'))

    render(
      <ArticlesPage
        initialArticles={makeListResult([article])}
        initialFeeds={[makeFeed()]}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /failing article/i }))

    const dialog = await screen.findByRole('dialog')
    expect(
      await within(dialog).findByRole('alert'),
    ).toHaveTextContent('Article 77 was not found.')

    fireEvent.keyDown(window, { key: 'Escape' })

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
  })
})
