import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ArticleListItem } from '@/server/articles'
import { ArticleList } from './article-list'

function makeArticle(
  overrides: Partial<ArticleListItem> = {},
): ArticleListItem {
  return {
    id: 1,
    feedId: 1,
    feedTitle: 'Example Tech Blog',
    externalId: 'guid-1',
    title: 'Sample Article',
    url: 'https://example.com/articles/1',
    author: 'Ada Lovelace',
    contentText: 'Sample content body.',
    publishedAt: new Date('2026-03-15T12:00:00.000Z'),
    collectedAt: new Date('2026-03-15T13:00:00.000Z'),
    saranStatus: 'pending',
    ...overrides,
  }
}

describe('ArticleList', () => {
  afterEach(() => {
    cleanup()
  })

  it('replaces the list with an announced spinner while loading', () => {
    render(
      <ArticleList
        articlesResult={{
          items: [],
          totalCount: 0,
          page: 1,
          pageSize: 25,
          totalPages: 0,
        }}
        isLoading
        onSelectArticle={vi.fn()}
        onPageChange={vi.fn()}
      />,
    )

    expect(
      screen.getByRole('status', { name: /loading articles/i }),
    ).toBeInTheDocument()
    expect(screen.queryByText(/no articles found/i)).not.toBeInTheDocument()
  })

  it('renders empty state and article rows with pagination callbacks', () => {
    const onSelectArticle = vi.fn()
    const onPageChange = vi.fn()
    const article = makeArticle({ id: 7, title: 'Clickable Article' })

    const { rerender } = render(
      <ArticleList
        articlesResult={{
          items: [],
          totalCount: 0,
          page: 1,
          pageSize: 25,
          totalPages: 0,
        }}
        isLoading={false}
        onSelectArticle={onSelectArticle}
        onPageChange={onPageChange}
      />,
    )

    expect(screen.getByText(/no articles found/i)).toBeInTheDocument()

    rerender(
      <ArticleList
        articlesResult={{
          items: [article],
          totalCount: 30,
          page: 1,
          pageSize: 25,
          totalPages: 2,
        }}
        isLoading={false}
        onSelectArticle={onSelectArticle}
        onPageChange={onPageChange}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /clickable article/i }))
    expect(onSelectArticle).toHaveBeenCalledWith(article)

    expect(screen.getByText(/showing 1–25 of 30 · page 1 of 2/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /previous/i })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: /next/i }))
    expect(onPageChange).toHaveBeenCalledWith(2)
  })
})
