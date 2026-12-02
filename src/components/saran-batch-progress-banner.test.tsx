// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SaranBatchProgressBanner } from './saran-batch-progress-banner'
import type { SaranBatchProgress } from '@/lib/fanout-saran'

afterEach(() => {
  cleanup()
})

const runningProgress: SaranBatchProgress = {
  status: 'running',
  total: 5,
  processed: 2,
  completedCount: 1,
  noProblemCount: 1,
  errorCount: 0,
  remainingCount: 3,
  currentArticleId: 103,
  rateLimitMessage: null,
}

describe('SaranBatchProgressBanner', () => {
  it('collapses the expanded toast into a compact Saran: X / Y pill when Minimize is clicked', () => {
    render(
      <SaranBatchProgressBanner
        progress={{
          ...runningProgress,
          rateLimitMessage: 'Rate limit reached.',
        }}
        isRunning={false}
        loadError={null}
        onDismiss={vi.fn()}
      />,
    )

    expect(screen.getByText(/Saran Batch: 2 \/ 5 processed/)).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Rate limit reached.')
    expect(screen.getByRole('button', { name: /dismiss/i })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /minimize/i }))

    const region = screen.getByRole('region', { name: /saran batch progress/i })
    expect(region).toHaveTextContent('Saran: 2 / 5')
    expect(
      screen.queryByText(/Saran Batch: 2 \/ 5 processed/),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /dismiss/i }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /expand/i })).toBeInTheDocument()
  })

  it('restores the full progress toast when Expand is clicked on the minimized pill', () => {
    render(
      <SaranBatchProgressBanner
        progress={{
          ...runningProgress,
          rateLimitMessage: 'Rate limit reached.',
        }}
        isRunning={false}
        loadError="Load failed."
        onDismiss={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /minimize/i }))
    expect(
      screen.queryByText(/Saran Batch: 2 \/ 5 processed/),
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /expand/i }))

    expect(screen.getByText(/Saran Batch: 2 \/ 5 processed/)).toBeInTheDocument()
    expect(screen.getByText('1 completed')).toBeInTheDocument()
    expect(screen.getByText('1 no_problem')).toBeInTheDocument()
    expect(screen.getByText('0 error')).toBeInTheDocument()
    expect(screen.getAllByRole('alert')).toHaveLength(2)
    expect(screen.getByRole('button', { name: /dismiss/i })).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /minimize/i }),
    ).toBeInTheDocument()
  })
})
