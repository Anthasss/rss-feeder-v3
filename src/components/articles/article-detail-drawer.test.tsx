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
import type { ArticleDetail, ArticleListItem } from '@/server/articles'

const mockGetArticleFn = vi.fn()
const mockGenerateArticleSaranFn = vi.fn()

vi.mock('@/server/articles', () => ({
  getArticleFn: (args: unknown) => mockGetArticleFn(args),
}))

vi.mock('@/server/saran', () => ({
  generateArticleSaranFn: (args: unknown) => mockGenerateArticleSaranFn(args),
}))

import { ArticleDetailDrawer } from './article-detail-drawer'

function makeArticle(
  overrides: Partial<ArticleListItem> = {},
): ArticleListItem {
  return {
    id: 42,
    feedId: 1,
    feedTitle: 'Example Tech Blog',
    externalId: 'guid-42',
    title: 'Sample Detail Article',
    url: 'https://example.com/articles/42',
    author: 'Grace Hopper',
    contentText: 'Plain text content.',
    publishedAt: new Date('2026-03-15T12:00:00.000Z'),
    collectedAt: new Date('2026-03-15T13:30:00.000Z'),
    saranStatus: 'pending',
    ...overrides,
  }
}

describe('ArticleDetailDrawer', () => {
  beforeEach(() => {
    mockGetArticleFn.mockReset()
    mockGenerateArticleSaranFn.mockReset()
  })

  afterEach(() => {
    cleanup()
  })

  it('loads article detail, hides non-http URLs, and notifies parent when Saran is generated', async () => {
    const article = makeArticle({ url: 'javascript:alert(1)' })
    const detail: ArticleDetail = {
      ...article,
      contentHtml: '<p>Loaded body</p>',
      saranError: null,
      saranProcessedAt: null,
      saran: [],
    }
    mockGetArticleFn.mockResolvedValue(detail)
    mockGenerateArticleSaranFn.mockResolvedValue({
      articleId: 42,
      status: 'completed',
      error: null,
      processedAt: new Date('2026-12-01T10:00:00.000Z'),
      saran: [
        {
          id: 1,
          articleId: 42,
          masalah: 'Problem',
          saran: 'Suggestion',
          buktiKutipan: 'Quote',
          persona: 'Citizen',
          createdAt: new Date('2026-12-01T10:00:00.000Z'),
        },
      ],
    })

    const onClose = vi.fn()
    const onSaranStatusUpdated = vi.fn()

    render(
      <ArticleDetailDrawer
        article={article}
        onClose={onClose}
        onSaranStatusUpdated={onSaranStatusUpdated}
      />,
    )

    const dialog = screen.getByRole('dialog')
    expect(dialog).toBeInTheDocument()
    expect(
      within(dialog).queryByRole('link', { name: /open original article/i }),
    ).not.toBeInTheDocument()

    expect(await within(dialog).findByText('Loaded body')).toBeInTheDocument()

    fireEvent.click(
      within(dialog).getByRole('button', { name: /generate saran/i }),
    )

    await waitFor(() => {
      expect(onSaranStatusUpdated).toHaveBeenCalledWith(42, 'completed')
    })

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
