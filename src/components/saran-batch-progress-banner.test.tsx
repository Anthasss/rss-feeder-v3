import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SaranBatchProgress } from '@/lib/fanout-saran'
import { SaranBatchProgressBanner } from './saran-batch-progress-banner'

function makeProgress(
  overrides: Partial<SaranBatchProgress> = {},
): SaranBatchProgress {
  return {
    status: 'running',
    total: 10,
    processed: 6,
    completedCount: 3,
    noProblemCount: 2,
    errorCount: 1,
    remainingCount: 4,
    currentArticleId: 7,
    rateLimitMessage: null,
    ...overrides,
  }
}

describe('SaranBatchProgressBanner', () => {
  afterEach(() => {
    cleanup()
  })

  it('displays processed / total computed from completed + no_problem + error in the header', () => {
    render(
      <SaranBatchProgressBanner
        progress={makeProgress({
          total: 10,
          processed: 0, // intentionally stale to verify processed = completed + no_problem + error
          completedCount: 3,
          noProblemCount: 2,
          errorCount: 1,
          remainingCount: 4,
        })}
        isRunning={true}
        loadError={null}
        onDismiss={vi.fn()}
      />,
    )

    const region = screen.getByRole('region', { name: /saran batch progress/i })
    expect(region).toHaveTextContent('6 / 10')
  })

  it('renders inline color-coded legend with swatches and counts for completed, no_problem, error, and remaining', () => {
    render(
      <SaranBatchProgressBanner
        progress={makeProgress({
          total: 10,
          completedCount: 3,
          noProblemCount: 2,
          errorCount: 1,
          remainingCount: 4,
        })}
        isRunning={true}
        loadError={null}
        onDismiss={vi.fn()}
      />,
    )

    const completedItem = screen.getByText('3 completed')
    const noProblemItem = screen.getByText('2 no_problem')
    const errorItem = screen.getByText('1 error')
    const remainingItem = screen.getByText('4 remaining')

    expect(completedItem).toBeInTheDocument()
    expect(noProblemItem).toBeInTheDocument()
    expect(errorItem).toBeInTheDocument()
    expect(remainingItem).toBeInTheDocument()

    const completedSwatch = completedItem.querySelector('[aria-hidden="true"]')
    const noProblemSwatch = noProblemItem.querySelector('[aria-hidden="true"]')
    const errorSwatch = errorItem.querySelector('[aria-hidden="true"]')
    const remainingSwatch = remainingItem.querySelector('[aria-hidden="true"]')

    expect(completedSwatch?.className).toMatch(/emerald|green/)
    expect(noProblemSwatch?.className).toMatch(/blue/)
    expect(errorSwatch?.className).toMatch(/destructive|red/)
    expect(remainingSwatch?.className).toMatch(/stone|muted/)
  })

  it('renders proportional solid segments with gaps for non-zero statuses and omits zero-count segments', () => {
    render(
      <SaranBatchProgressBanner
        progress={makeProgress({
          total: 10,
          completedCount: 5,
          noProblemCount: 0,
          errorCount: 2,
          remainingCount: 3,
        })}
        isRunning={true}
        loadError={null}
        onDismiss={vi.fn()}
      />,
    )

    const region = screen.getByRole('region', { name: /saran batch progress/i })
    expect(region).toHaveClass('rounded-none')

    const progressBar = screen.getByRole('progressbar', {
      name: /saran batch progress bar/i,
    })
    expect(progressBar).toHaveClass('gap-0.5', 'rounded-none')
    expect(progressBar).toHaveAttribute('aria-valuenow', '7')
    expect(progressBar).toHaveAttribute('aria-valuemin', '0')
    expect(progressBar).toHaveAttribute('aria-valuemax', '10')

    const segments = Array.from(
      progressBar.querySelectorAll('[data-status]'),
    ) as HTMLElement[]
    expect(segments).toHaveLength(3)
    expect(segments.map((el) => el.dataset.status)).toEqual([
      'completed',
      'error',
      'remaining',
    ])
    expect(segments[0].style.width).toBe('50%')
    expect(segments[1].style.width).toBe('20%')
    expect(segments[2].style.width).toBe('30%')
    for (const seg of segments) {
      expect(seg).toHaveClass('rounded-none')
    }
  })

  it('omits the segmented bar when total is 0', () => {
    render(
      <SaranBatchProgressBanner
        progress={makeProgress({
          status: 'completed',
          total: 0,
          processed: 0,
          completedCount: 0,
          noProblemCount: 0,
          errorCount: 0,
          remainingCount: 0,
        })}
        isRunning={false}
        loadError={null}
        onDismiss={vi.fn()}
      />,
    )

    expect(screen.getByText('No pending Articles to process.')).toBeInTheDocument()
    expect(
      screen.queryByRole('progressbar', { name: /saran batch progress bar/i }),
    ).not.toBeInTheDocument()
  })
})
