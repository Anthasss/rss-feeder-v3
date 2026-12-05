import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SaranBatchProvider } from '@/components/saran-batch-provider'
import { DEFAULT_FILTERS } from './article-helpers'
import { ArticleHeader } from './article-header'

vi.mock('@/server/saran', () => ({
  generateArticleSaranFn: vi.fn(),
  listPendingSaranArticleIdsFn: vi.fn().mockResolvedValue([]),
}))

describe('ArticleHeader', () => {
  afterEach(() => {
    cleanup()
  })

  it('renders feed count, matched count, export links matching filters, and Generate Saran button', () => {
    render(
      <SaranBatchProvider>
        <ArticleHeader
          feedCount={2}
          totalCount={14}
          isLoading={false}
          filters={{
            ...DEFAULT_FILTERS,
            feedId: '3',
            query: 'water',
          }}
        />
      </SaranBatchProvider>,
    )

    expect(
      screen.getByText(/collected articles from 2 feeds\./i),
    ).toBeInTheDocument()
    expect(screen.getByText(/14 articles matched/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /export csv/i })).toHaveAttribute(
      'href',
      '/api/saran/export?format=csv&query=water&feedId=3&sortBy=publishedAt',
    )
    expect(
      screen.getByRole('link', { name: /export jsonl/i }),
    ).toHaveAttribute(
      'href',
      '/api/saran/export?format=jsonl&query=water&feedId=3&sortBy=publishedAt',
    )
    expect(
      screen.getByRole('button', { name: /generate saran/i }),
    ).toBeEnabled()
  })
})
