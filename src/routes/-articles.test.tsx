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
import { SaranBatchProgressBanner } from '@/components/saran-batch-progress-banner'
import { SaranBatchProvider, useSaranBatch } from '@/components/saran-batch-provider'
import type { Feed } from '@/db/schema'
import type {
  ArticleDetail,
  ArticleListItem,
  ListArticlesResult,
} from '@/server/articles'

const mockListArticlesFn = vi.fn()
const mockGetArticleFn = vi.fn()
const mockListFeedsFn = vi.fn()
const mockGenerateArticleSaranFn = vi.fn()
const mockListPendingSaranArticleIdsFn = vi.fn()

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

vi.mock('@/server/saran', () => ({
  generateArticleSaranFn: (args: unknown) => mockGenerateArticleSaranFn(args),
  listPendingSaranArticleIdsFn: () => mockListPendingSaranArticleIdsFn(),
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
    saranStatus: 'pending',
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

function SaranToastHarness() {
  const { progress, isRunning, loadError, clearProgress } = useSaranBatch()
  return (
    <SaranBatchProgressBanner
      progress={progress}
      isRunning={isRunning}
      loadError={loadError}
      onDismiss={clearProgress}
    />
  )
}

function renderWithBatchProvider(
  ui: React.ReactElement,
  { withToast = false }: { withToast?: boolean } = {},
) {
  return render(
    <SaranBatchProvider>
      {ui}
      {withToast && <SaranToastHarness />}
    </SaranBatchProvider>,
  )
}

describe('ArticlesPage', () => {
  beforeEach(() => {
    mockListArticlesFn.mockReset()
    mockGetArticleFn.mockReset()
    mockListFeedsFn.mockReset()
    mockGenerateArticleSaranFn.mockReset()
    mockListPendingSaranArticleIdsFn.mockReset()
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

    renderWithBatchProvider(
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
    renderWithBatchProvider(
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

    renderWithBatchProvider(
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

    renderWithBatchProvider(<ArticlesPage initialArticles={initial} initialFeeds={feeds} />)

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
          from: '2026-03-01',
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
          from: '2026-03-01',
          to: '2026-03-15',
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
          from: '2026-03-01',
          to: '2026-03-15',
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
          from: '2026-03-01',
          to: '2026-03-15',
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

    renderWithBatchProvider(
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

    renderWithBatchProvider(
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
      saranError: null,
      saranProcessedAt: null,
      saran: [],
    }

    mockListArticlesFn.mockResolvedValue(makeListResult([article]))
    mockGetArticleFn.mockResolvedValue(detail)

    renderWithBatchProvider(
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
    expect(drawer.getByText(/2026-03-15 20:00 GMT\+8/)).toBeInTheDocument()
    expect(drawer.getByText(/2026-03-15 21:30 GMT\+8/)).toBeInTheDocument()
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

    renderWithBatchProvider(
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

  it('generates Saran from pending Article in detail drawer and renders resulting Saran cards', async () => {
    const article = makeArticle({
      id: 91,
      title: 'Krisis Air Bersih di Desa',
      saranStatus: 'pending',
    })
    const detail: ArticleDetail = {
      ...article,
      contentHtml: '<p>Warga mengeluh kesulitan air bersih.</p>',
      saranError: null,
      saranProcessedAt: null,
      saran: [],
    }

    mockGetArticleFn.mockResolvedValue(detail)
    mockGenerateArticleSaranFn.mockResolvedValue({
      articleId: 91,
      status: 'completed',
      error: null,
      processedAt: new Date('2026-12-01T10:00:00.000Z'),
      saran: [
        {
          id: 501,
          articleId: 91,
          masalah: 'Warga desa kesulitan memperoleh air bersih.',
          saran: 'Pemda perlu segera memasang jaringan pipa air bersih.',
          buktiKutipan: 'kesulitan air bersih',
          persona: 'ibu rumah tangga yang bicara apa adanya dan peduli pada keluarga',
          createdAt: new Date('2026-12-01T10:00:00.000Z'),
        },
      ],
    })

    renderWithBatchProvider(
      <ArticlesPage
        initialArticles={makeListResult([article])}
        initialFeeds={[makeFeed()]}
      />,
    )

    fireEvent.click(
      screen.getByRole('button', { name: /krisis air bersih di desa/i }),
    )

    const dialog = await screen.findByRole('dialog')
    const drawer = within(dialog)

    expect(drawer.getByText('pending')).toBeInTheDocument()
    const generateBtn = drawer.getByRole('button', { name: /generate saran/i })
    fireEvent.click(generateBtn)

    await waitFor(() => {
      expect(mockGenerateArticleSaranFn).toHaveBeenCalledWith({
        data: { articleId: 91 },
      })
    })

    const saranRegion = within(drawer.getByRole('region', { name: 'Saran' }))
    expect(
      await saranRegion.findByText(
        'Pemda perlu segera memasang jaringan pipa air bersih.',
      ),
    ).toBeInTheDocument()
    expect(
      saranRegion.getByText('Warga desa kesulitan memperoleh air bersih.'),
    ).toBeInTheDocument()
    expect(saranRegion.getByText(/kesulitan air bersih/)).toBeInTheDocument()
    expect(drawer.getByText('completed')).toBeInTheDocument()
    expect(
      drawer.queryByRole('button', { name: /generate saran/i }),
    ).not.toBeInTheDocument()
  })

  it('displays Retry button and error message for error Articles and hides action buttons for no_problem', async () => {
    const erroredArticle = makeArticle({
      id: 92,
      title: 'Artikel Gagal Sebelumnya',
      saranStatus: 'error',
    })
    const erroredDetail: ArticleDetail = {
      ...erroredArticle,
      contentHtml: '<p>Festival budaya tahunan.</p>',
      saranError: 'Gemini API timeout',
      saranProcessedAt: new Date('2026-12-01T08:00:00.000Z'),
      saran: [],
    }

    mockGetArticleFn.mockResolvedValue(erroredDetail)
    mockGenerateArticleSaranFn.mockResolvedValue({
      articleId: 92,
      status: 'no_problem',
      error: null,
      processedAt: new Date('2026-12-01T11:00:00.000Z'),
      saran: [],
    })

    renderWithBatchProvider(
      <ArticlesPage
        initialArticles={makeListResult([erroredArticle])}
        initialFeeds={[makeFeed()]}
      />,
    )

    fireEvent.click(
      screen.getByRole('button', { name: /artikel gagal sebelumnya/i }),
    )

    const dialog = await screen.findByRole('dialog')
    const drawer = within(dialog)

    expect(drawer.getByText('error')).toBeInTheDocument()
    expect(drawer.getByText(/Gemini API timeout/)).toBeInTheDocument()
    const retryBtn = drawer.getByRole('button', { name: /retry/i })
    fireEvent.click(retryBtn)

    await waitFor(() => {
      expect(mockGenerateArticleSaranFn).toHaveBeenCalledWith({
        data: { articleId: 92, retry: true },
      })
    })

    expect(await drawer.findByText('no_problem')).toBeInTheDocument()
    expect(
      drawer.queryByRole('button', { name: /retry/i }),
    ).not.toBeInTheDocument()
    expect(
      drawer.queryByRole('button', { name: /generate saran/i }),
    ).not.toBeInTheDocument()
  })

  it('provides Export CSV and Export JSONL download links matching active filters', async () => {
    mockListArticlesFn.mockResolvedValue(makeListResult([makeArticle()]))

    renderWithBatchProvider(
      <ArticlesPage
        initialArticles={makeListResult([makeArticle()])}
        initialFeeds={[makeFeed({ id: 3, title: 'Civic News' })]}
      />,
    )

    const csvLink = screen.getByRole('link', { name: /export csv/i })
    const jsonlLink = screen.getByRole('link', { name: /export jsonl/i })

    expect(csvLink).toHaveAttribute(
      'href',
      '/api/saran/export?format=csv&sortBy=publishedAt',
    )
    expect(csvLink).toHaveAttribute('download', 'saran-dataset.csv')
    expect(jsonlLink).toHaveAttribute(
      'href',
      '/api/saran/export?format=jsonl&sortBy=publishedAt',
    )
    expect(jsonlLink).toHaveAttribute('download', 'saran-dataset.jsonl')

    fireEvent.change(screen.getByLabelText('Feed'), {
      target: { value: '3' },
    })
    fireEvent.change(screen.getByLabelText('From Date'), {
      target: { value: '2026-03-10' },
    })
    fireEvent.change(screen.getByLabelText('To Date'), {
      target: { value: '2026-03-15' },
    })

    await waitFor(() => {
      expect(csvLink).toHaveAttribute(
        'href',
        '/api/saran/export?format=csv&feedId=3&from=2026-03-10&to=2026-03-15&sortBy=publishedAt',
      )
      expect(jsonlLink).toHaveAttribute(
        'href',
        '/api/saran/export?format=jsonl&feedId=3&from=2026-03-10&to=2026-03-15&sortBy=publishedAt',
      )
    })
  })

  it('fans out batch Generate Saran for pending Articles with live progress counts', async () => {
    const articles = [
      makeArticle({ id: 101, title: 'Pending One', saranStatus: 'pending' }),
      makeArticle({ id: 102, title: 'Pending Two', saranStatus: 'pending' }),
      makeArticle({ id: 103, title: 'Pending Three', saranStatus: 'pending' }),
    ]

    mockListPendingSaranArticleIdsFn.mockResolvedValue([101, 102, 103])
    mockGenerateArticleSaranFn.mockImplementation(
      async ({ data }: { data: { articleId: number } }) => {
        if (data.articleId === 101) {
          return {
            articleId: 101,
            status: 'completed',
            error: null,
            processedAt: new Date('2026-12-02T00:00:00.000Z'),
            saran: [],
          }
        }
        if (data.articleId === 102) {
          return {
            articleId: 102,
            status: 'no_problem',
            error: null,
            processedAt: new Date('2026-12-02T00:00:00.000Z'),
            saran: [],
          }
        }
        throw new Error('Scrape failed')
      },
    )

    renderWithBatchProvider(
      <ArticlesPage
        initialArticles={makeListResult(articles)}
        initialFeeds={[makeFeed()]}
        saranPacingMs={0}
      />,
      { withToast: true },
    )

    fireEvent.click(screen.getByRole('button', { name: /generate saran/i }))

    await waitFor(() => {
      expect(mockListPendingSaranArticleIdsFn).toHaveBeenCalledTimes(1)
      expect(mockGenerateArticleSaranFn).toHaveBeenCalledTimes(3)
    })

    expect(mockGenerateArticleSaranFn).toHaveBeenNthCalledWith(1, {
      data: { articleId: 101 },
    })
    expect(mockGenerateArticleSaranFn).toHaveBeenNthCalledWith(2, {
      data: { articleId: 102 },
    })
    expect(mockGenerateArticleSaranFn).toHaveBeenNthCalledWith(3, {
      data: { articleId: 103 },
    })

    const progressRegion = screen.getByRole('region', {
      name: /saran batch progress/i,
    })
    expect(within(progressRegion).getByText(/3\s*\/\s*3/)).toBeInTheDocument()
    expect(within(progressRegion).getByText(/1 completed/i)).toBeInTheDocument()
    expect(
      within(progressRegion).getByText(/1 no_problem/i),
    ).toBeInTheDocument()
    expect(within(progressRegion).getByText(/1 error/i)).toBeInTheDocument()
  })

  it('stops batch Generate Saran immediately on 429 and displays rate-limit pause message', async () => {
    const articles = [
      makeArticle({ id: 201, title: 'Pending A', saranStatus: 'pending' }),
      makeArticle({ id: 202, title: 'Pending B', saranStatus: 'pending' }),
      makeArticle({ id: 203, title: 'Pending C', saranStatus: 'pending' }),
    ]

    mockListPendingSaranArticleIdsFn.mockResolvedValue([201, 202, 203])
    mockGenerateArticleSaranFn.mockImplementation(
      async ({ data }: { data: { articleId: number } }) => {
        if (data.articleId === 201) {
          return {
            articleId: 201,
            status: 'completed',
            error: null,
            processedAt: new Date('2026-12-02T00:00:00.000Z'),
            saran: [],
          }
        }
        throw new Error('429 RESOURCE_EXHAUSTED: Quota exceeded')
      },
    )

    renderWithBatchProvider(
      <ArticlesPage
        initialArticles={makeListResult(articles)}
        initialFeeds={[makeFeed()]}
        saranPacingMs={0}
      />,
      { withToast: true },
    )

    fireEvent.click(screen.getByRole('button', { name: /generate saran/i }))

    await waitFor(() => {
      expect(mockGenerateArticleSaranFn).toHaveBeenCalledTimes(2)
    })

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/429|rate limit/i)

    const progressRegion = screen.getByRole('region', {
      name: /saran batch progress/i,
    })
    expect(within(progressRegion).getByText(/1\s*\/\s*3/)).toBeInTheDocument()
    expect(within(progressRegion).getByText(/1 completed/i)).toBeInTheDocument()
  })

  it('renders a Saran status badge on each Article row and filters by Saran Status', async () => {
    const articles = [
      makeArticle({ id: 1, title: 'Pending Article', saranStatus: 'pending' }),
      makeArticle({
        id: 2,
        title: 'Completed Article',
        saranStatus: 'completed',
      }),
      makeArticle({
        id: 3,
        title: 'No Problem Article',
        saranStatus: 'no_problem',
      }),
      makeArticle({ id: 4, title: 'Error Article', saranStatus: 'error' }),
    ]

    mockListArticlesFn
      .mockResolvedValueOnce(
        makeListResult([
          makeArticle({
            id: 2,
            title: 'Completed Article',
            saranStatus: 'completed',
          }),
        ]),
      )
      .mockResolvedValueOnce(makeListResult(articles))

    renderWithBatchProvider(
      <ArticlesPage
        initialArticles={makeListResult(articles)}
        initialFeeds={[makeFeed()]}
      />,
    )

    const pendingRow = screen
      .getByRole('button', { name: /pending article/i })
    const pendingBadge = within(pendingRow).getByText('pending')
    expect(pendingBadge).toBeInTheDocument()
    expect(pendingBadge).toHaveClass('w-24', 'justify-center')
    const completedRow = screen
      .getByRole('button', { name: /completed article/i })
    const completedBadge = within(completedRow).getByText('completed')
    expect(completedBadge).toBeInTheDocument()
    expect(completedBadge).toHaveClass('w-24', 'justify-center')
    expect(completedBadge.className).toMatch(/bg-green-/)
    const noProblemRow = screen
      .getByRole('button', { name: /no problem article/i })
    const noProblemBadge = within(noProblemRow).getByText('no_problem')
    expect(noProblemBadge).toBeInTheDocument()
    expect(noProblemBadge).toHaveClass('w-24', 'justify-center')
    expect(noProblemBadge.className).toMatch(/bg-amber-/)
    const errorRow = screen.getByRole('button', { name: /error article/i })
    const errorBadge = within(errorRow).getByText('error')
    expect(errorBadge).toBeInTheDocument()
    expect(errorBadge).toHaveClass('w-24', 'justify-center')

    const statusSelect = screen.getByLabelText(/saran status/i)
    expect(statusSelect).toHaveValue('all')
    expect(
      within(statusSelect).getByRole('option', { name: /all/i }),
    ).toBeInTheDocument()
    expect(
      within(statusSelect).getByRole('option', { name: 'Pending' }),
    ).toBeInTheDocument()
    expect(
      within(statusSelect).getByRole('option', { name: 'Completed' }),
    ).toBeInTheDocument()
    expect(
      within(statusSelect).getByRole('option', { name: 'No Problem' }),
    ).toBeInTheDocument()
    expect(
      within(statusSelect).getByRole('option', { name: 'Error' }),
    ).toBeInTheDocument()

    fireEvent.change(statusSelect, { target: { value: 'completed' } })

    await waitFor(() => {
      expect(mockListArticlesFn).toHaveBeenCalledWith({
        data: {
          query: undefined,
          feedId: undefined,
          saranStatus: 'completed',
          from: undefined,
          to: undefined,
          sortBy: 'publishedAt',
          sortOrder: 'desc',
          page: 1,
        },
      })
    })

    expect(await screen.findByText('Completed Article')).toBeInTheDocument()
    expect(screen.queryByText('Pending Article')).not.toBeInTheDocument()

    const clearBtn = screen.getByRole('button', { name: /clear filters/i })
    fireEvent.click(clearBtn)

    await waitFor(() => {
      expect(mockListArticlesFn).toHaveBeenCalledTimes(2)
    })
    expect(statusSelect).toHaveValue('all')
  })

  it('keeps Generate Saran disabled and syncs Article statuses when unmounting and returning while a batch is running', async () => {
    const articles = [
      makeArticle({ id: 101, title: 'Pending One', saranStatus: 'pending' }),
      makeArticle({ id: 102, title: 'Pending Two', saranStatus: 'pending' }),
    ]

    let resolveFirst!: (value: {
      articleId: number
      status: 'completed'
      error: null
      processedAt: Date
      saran: []
    }) => void
    let resolveSecond!: (value: {
      articleId: number
      status: 'no_problem'
      error: null
      processedAt: Date
      saran: []
    }) => void

    mockListPendingSaranArticleIdsFn.mockResolvedValue([101, 102])
    mockGenerateArticleSaranFn.mockImplementation(
      ({ data }: { data: { articleId: number } }) => {
        if (data.articleId === 101) {
          return new Promise((resolve) => {
            resolveFirst = resolve
          })
        }
        return new Promise((resolve) => {
          resolveSecond = resolve
        })
      },
    )

    const { rerender } = render(
      <SaranBatchProvider pacingMs={0}>
        <ArticlesPage
          initialArticles={makeListResult(articles)}
          initialFeeds={[makeFeed()]}
          saranPacingMs={0}
        />
      </SaranBatchProvider>,
    )

    const startButton = screen.getByRole('button', { name: /generate saran/i })
    fireEvent.click(startButton)

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /generating saran/i }),
      ).toBeDisabled()
    })

    // Simulate navigating away from /articles (ArticlesPage unmounts, provider stays mounted)
    rerender(
      <SaranBatchProvider pacingMs={0}>
        <div>Other Route</div>
      </SaranBatchProvider>,
    )
    expect(
      screen.queryByRole('button', { name: /generating saran/i }),
    ).not.toBeInTheDocument()

    // Complete first article while away from /articles
    resolveFirst({
      articleId: 101,
      status: 'completed',
      error: null,
      processedAt: new Date('2026-12-02T00:00:00.000Z'),
      saran: [],
    })

    await waitFor(() => {
      expect(mockGenerateArticleSaranFn).toHaveBeenCalledTimes(2)
    })

    // Simulate navigating back to /articles while second article is still running
    rerender(
      <SaranBatchProvider pacingMs={0}>
        <ArticlesPage
          initialArticles={makeListResult(articles)}
          initialFeeds={[makeFeed()]}
          saranPacingMs={0}
        />
      </SaranBatchProvider>,
    )

    expect(
      screen.getByRole('button', { name: /generating saran/i }),
    ).toBeDisabled()
    const firstRow = screen.getByRole('button', { name: /pending one/i })
    expect(within(firstRow).getByText('completed')).toBeInTheDocument()

    // Complete second article in real time while back on /articles
    resolveSecond({
      articleId: 102,
      status: 'no_problem',
      error: null,
      processedAt: new Date('2026-12-02T00:00:00.000Z'),
      saran: [],
    })

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /generate saran/i }),
      ).toBeEnabled()
    })
    const secondRow = screen.getByRole('button', { name: /pending two/i })
    expect(within(secondRow).getByText('no_problem')).toBeInTheDocument()
  })
})
