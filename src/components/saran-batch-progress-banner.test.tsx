import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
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

  it('renders inline color-coded legend with swatches and counts for completed, no_problem, and error without remaining', () => {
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

    expect(completedItem).toBeInTheDocument()
    expect(noProblemItem).toBeInTheDocument()
    expect(errorItem).toBeInTheDocument()
    expect(screen.queryByText(/remaining/i)).not.toBeInTheDocument()

    const completedSwatch = completedItem.querySelector('[aria-hidden="true"]')
    const noProblemSwatch = noProblemItem.querySelector('[aria-hidden="true"]')
    const errorSwatch = errorItem.querySelector('[aria-hidden="true"]')

    expect(completedSwatch?.className).toMatch(/green/)
    expect(noProblemSwatch?.className).toMatch(/amber/)
    expect(errorSwatch?.className).toMatch(/destructive|red/)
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

    expect(
      screen.getByText('No pending Articles to process.'),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('progressbar', { name: /saran batch progress bar/i }),
    ).not.toBeInTheDocument()
  })

  it('collapses the expanded toast into a compact Saran: X / Y pill when Minimize is clicked', () => {
    render(
      <SaranBatchProgressBanner
        progress={makeProgress({
          total: 5,
          processed: 2,
          completedCount: 1,
          noProblemCount: 1,
          errorCount: 0,
          remainingCount: 3,
          rateLimitMessage: 'Rate limit reached.',
        })}
        isRunning={false}
        loadError={null}
        onDismiss={vi.fn()}
      />,
    )

    expect(screen.getByText('2 / 5')).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Rate limit reached.')
    expect(screen.getByRole('button', { name: /dismiss/i })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /minimize/i }))

    const region = screen.getByRole('region', { name: /saran batch progress/i })
    expect(region).toHaveTextContent('Saran: 2 / 5')
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /dismiss/i }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /expand/i })).toBeInTheDocument()
  })

  it('restores the full progress toast when Expand is clicked on the minimized pill', () => {
    render(
      <SaranBatchProgressBanner
        progress={makeProgress({
          total: 5,
          processed: 2,
          completedCount: 1,
          noProblemCount: 1,
          errorCount: 0,
          remainingCount: 3,
          rateLimitMessage: 'Rate limit reached.',
        })}
        isRunning={false}
        loadError="Load failed."
        onDismiss={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /minimize/i }))
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /expand/i }))

    expect(screen.getByText('2 / 5')).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toBeInTheDocument()
    expect(screen.getByText('1 completed')).toBeInTheDocument()
    expect(screen.getByText('1 no_problem')).toBeInTheDocument()
    expect(screen.getByText('0 error')).toBeInTheDocument()
    expect(screen.getAllByRole('alert')).toHaveLength(2)
    expect(screen.getByRole('button', { name: /dismiss/i })).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /minimize/i }),
    ).toBeInTheDocument()
  })

  it('places Minimize to the left of icon-only Stop/Dismiss with popover descriptions on the right', () => {
    const { rerender } = render(
      <SaranBatchProgressBanner
        progress={makeProgress()}
        isRunning={true}
        loadError={null}
        onStop={vi.fn()}
        onDismiss={vi.fn()}
      />,
    )

    const buttonsRunning = screen.getAllByRole('button')
    expect(buttonsRunning[0]).toHaveAccessibleName('Minimize')
    expect(buttonsRunning[1]).toHaveAccessibleName('Stop')
    expect(buttonsRunning[1]).toHaveTextContent('')
    expect(buttonsRunning[1]).toHaveAccessibleDescription('Stop batch processing')

    rerender(
      <SaranBatchProgressBanner
        progress={makeProgress({ status: 'completed' })}
        isRunning={false}
        loadError={null}
        onStop={vi.fn()}
        onDismiss={vi.fn()}
      />,
    )

    const buttonsIdle = screen.getAllByRole('button')
    expect(buttonsIdle[0]).toHaveAccessibleName('Minimize')
    expect(buttonsIdle[1]).toHaveAccessibleName('Dismiss')
    expect(buttonsIdle[1]).toHaveTextContent('')
    expect(buttonsIdle[1]).toHaveAccessibleDescription('Dismiss progress')
  })
})
