import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { DashboardData } from '@/server/dashboard-core'
import { DashboardSummaryCards } from './dashboard-summary-cards'

function makeMetrics(
  overrides: Partial<DashboardData['metrics']> = {},
): DashboardData['metrics'] {
  return {
    feeds: {
      total: 3,
      active: 2,
      disabled: 1,
    },
    articles: {
      total: 128,
      byStatus: {
        pending: 40,
        completed: 70,
        no_problem: 15,
        error: 3,
      },
    },
    saran: {
      generated: 200,
      manual: 45,
    },
    ...overrides,
  }
}

function renderCards(
  overrides: Partial<React.ComponentProps<typeof DashboardSummaryCards>> = {},
) {
  return render(
    <DashboardSummaryCards
      metrics={makeMetrics()}
      isFetchingActiveFeeds={false}
      isGeneratingSaran={false}
      onFetchAllActive={vi.fn()}
      onGenerateSaran={vi.fn()}
      {...overrides}
    />,
  )
}

describe('DashboardSummaryCards', () => {
  afterEach(() => {
    cleanup()
  })

  it('renders Feeds, Articles, Generated Saran, and Manual Saran metric cards', () => {
    renderCards()

    const feedsCard = screen.getByTestId('metric-card-feeds')
    expect(within(feedsCard).getByText('3')).toBeInTheDocument()
    expect(within(feedsCard).getByText(/2 active/i)).toBeInTheDocument()
    expect(within(feedsCard).getByText(/1 disabled/i)).toBeInTheDocument()

    const articlesCard = screen.getByTestId('metric-card-articles')
    expect(within(articlesCard).getByText('128')).toBeInTheDocument()

    const generatedCard = screen.getByTestId('metric-card-generated-saran')
    expect(
      within(generatedCard).getByText('Generated Saran Collected'),
    ).toBeInTheDocument()
    expect(within(generatedCard).getByText('200')).toBeInTheDocument()
    expect(within(generatedCard).getByText(/40 pending/i)).toBeInTheDocument()
    expect(within(generatedCard).getByText(/70 completed/i)).toBeInTheDocument()
    expect(
      within(generatedCard).getByText(/15 no_problem/i),
    ).toBeInTheDocument()
    expect(within(generatedCard).getByText(/3 error/i)).toBeInTheDocument()

    const manualCard = screen.getByTestId('metric-card-manual-saran')
    expect(
      within(manualCard).getByText('Manual Saran Collected'),
    ).toBeInTheDocument()
    expect(within(manualCard).getByText('45')).toBeInTheDocument()
    expect(
      within(manualCard).getByText('Added via kotak saran app'),
    ).toBeInTheDocument()
  })

  it('no longer renders a Recent Fetch Runs summary card', () => {
    renderCards()

    expect(
      screen.queryByTestId('metric-card-fetch-runs'),
    ).not.toBeInTheDocument()
  })

  it('renders the batch actions on the cards they affect and calls them', () => {
    const onFetchAllActive = vi.fn()
    const onGenerateSaran = vi.fn()
    renderCards({ onFetchAllActive, onGenerateSaran })

    const feedsCard = screen.getByTestId('metric-card-feeds')
    fireEvent.click(
      within(feedsCard).getByRole('button', { name: 'Fetch All Active Feeds' }),
    )
    expect(onFetchAllActive).toHaveBeenCalledTimes(1)

    const generatedCard = screen.getByTestId('metric-card-generated-saran')
    fireEvent.click(
      within(generatedCard).getByRole('button', { name: 'Generate Saran' }),
    )
    expect(onGenerateSaran).toHaveBeenCalledTimes(1)
  })

  it('disables the fetch action without active Feeds or while fetching', () => {
    const { rerender } = renderCards({
      metrics: makeMetrics({ feeds: { total: 1, active: 0, disabled: 1 } }),
    })
    expect(
      screen.getByRole('button', { name: 'Fetch All Active Feeds' }),
    ).toBeDisabled()

    rerender(
      <DashboardSummaryCards
        metrics={makeMetrics()}
        isFetchingActiveFeeds
        isGeneratingSaran={false}
        onFetchAllActive={vi.fn()}
        onGenerateSaran={vi.fn()}
      />,
    )
    expect(
      screen.getByRole('button', { name: 'Fetch All Active Feeds' }),
    ).toBeDisabled()
  })

  it('disables the generate action while generating', () => {
    renderCards({ isGeneratingSaran: true })

    expect(
      screen.getByRole('button', { name: 'Generate Saran' }),
    ).toBeDisabled()
  })
})
