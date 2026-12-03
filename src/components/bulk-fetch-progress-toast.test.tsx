import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { FeedFetchProgress } from '@/lib/fanout-fetch'
import { BulkFetchProgressToast } from './bulk-fetch-progress-toast'

function makeItem(
  overrides: Partial<FeedFetchProgress> = {},
): FeedFetchProgress {
  return {
    feedId: 1,
    feedTitle: 'Example Tech Blog',
    status: 'pending',
    addedCount: 0,
    skippedCount: 0,
    errorMessage: null,
    lastFetchedAt: null,
    ...overrides,
  }
}

describe('BulkFetchProgressToast', () => {
  afterEach(() => {
    cleanup()
  })

  it('renders nothing when items is empty', () => {
    const { container } = render(
      <BulkFetchProgressToast
        items={[]}
        isFetching={false}
        onDismiss={vi.fn()}
      />,
    )

    expect(container).toBeEmptyDOMElement()
  })

  it('renders expanded compact card with capped scrollable per-Feed list', () => {
    const items: FeedFetchProgress[] = [
      makeItem({ feedId: 1, feedTitle: 'Feed One', status: 'succeeded', addedCount: 2, skippedCount: 1 }),
      makeItem({ feedId: 2, feedTitle: 'Feed Two', status: 'fetching' }),
      makeItem({ feedId: 3, feedTitle: 'Feed Three', status: 'pending' }),
      makeItem({
        feedId: 4,
        feedTitle: 'Feed Four',
        status: 'failed',
        errorMessage: 'HTTP 500',
      }),
    ]

    render(
      <BulkFetchProgressToast
        items={items}
        isFetching={true}
        onDismiss={vi.fn()}
      />,
    )

    const region = screen.getByRole('region', { name: /bulk fetch progress/i })
    expect(region).toHaveClass('rounded-none', 'w-[min(24rem,calc(100vw-2rem))]')
    expect(region).toHaveTextContent('Bulk Fetch Progress (2 / 4 completed)')

    const list = within(region).getByRole('list')
    expect(list).toHaveClass('max-h-56', 'overflow-y-auto')

    expect(within(list).getByText('Feed One')).toBeInTheDocument()
    expect(within(list).getByText('2 added, 1 skipped')).toBeInTheDocument()
    expect(within(list).getByText('Feed Two')).toBeInTheDocument()
    expect(within(list).getByText('Fetching...')).toBeInTheDocument()
    expect(within(list).getByText('Feed Three')).toBeInTheDocument()
    expect(within(list).getByText('Pending')).toBeInTheDocument()
    expect(within(list).getByText('Feed Four')).toBeInTheDocument()
    expect(within(list).getByText('HTTP 500')).toBeInTheDocument()
  })

  it('collapses to a compact Fetch: X / Y pill when Minimize is clicked and restores when Expand is clicked', () => {
    const items: FeedFetchProgress[] = [
      makeItem({ feedId: 1, feedTitle: 'Feed One', status: 'succeeded', addedCount: 2, skippedCount: 1 }),
      makeItem({ feedId: 2, feedTitle: 'Feed Two', status: 'fetching' }),
    ]

    render(
      <BulkFetchProgressToast
        items={items}
        isFetching={true}
        onDismiss={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /minimize/i }))

    const region = screen.getByRole('region', { name: /bulk fetch progress/i })
    expect(region).toHaveClass('w-auto')
    expect(region).toHaveTextContent('Fetch: 1 / 2')
    expect(screen.queryByRole('list')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /expand/i }))

    expect(screen.getByRole('region', { name: /bulk fetch progress/i })).toHaveClass(
      'w-[min(24rem,calc(100vw-2rem))]',
    )
    expect(screen.getByRole('list')).toBeInTheDocument()
    expect(screen.getByText('Feed One')).toBeInTheDocument()
  })

  it('shows Dismiss only when fetching is finished and invokes onDismiss when clicked', () => {
    const onDismiss = vi.fn()
    const items: FeedFetchProgress[] = [
      makeItem({ feedId: 1, feedTitle: 'Feed One', status: 'succeeded', addedCount: 1, skippedCount: 0 }),
    ]

    const { rerender } = render(
      <BulkFetchProgressToast
        items={items}
        isFetching={true}
        onDismiss={onDismiss}
      />,
    )

    expect(
      screen.queryByRole('button', { name: /dismiss/i }),
    ).not.toBeInTheDocument()

    rerender(
      <BulkFetchProgressToast
        items={items}
        isFetching={false}
        onDismiss={onDismiss}
      />,
    )

    const dismissButton = screen.getByRole('button', { name: /dismiss/i })
    fireEvent.click(dismissButton)
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })
})
