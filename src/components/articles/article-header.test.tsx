import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SaranBatchProvider } from '@/components/saran-batch-provider'
import { ArticleHeader } from './article-header'

vi.mock('@/server/saran', () => ({
  generateArticleSaranFn: vi.fn(),
  listPendingSaranArticleIdsFn: vi.fn().mockResolvedValue([]),
}))

describe('ArticleHeader', () => {
  afterEach(() => {
    cleanup()
  })

  it('renders feed count, matched count, and Generate Saran button without export controls', () => {
    render(
      <SaranBatchProvider>
        <ArticleHeader feedCount={2} totalCount={14} isLoading={false} />
      </SaranBatchProvider>,
    )

    expect(
      screen.getByText(/collected articles from 2 feeds\./i),
    ).toBeInTheDocument()
    expect(screen.getByText(/14 articles matched/i)).toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: /export csv/i }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: /export jsonl/i }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /generate saran/i }),
    ).toBeEnabled()
  })
})
