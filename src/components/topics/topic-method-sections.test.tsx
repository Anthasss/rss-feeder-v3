import '@testing-library/jest-dom/vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { Topic, TopicMethod } from '@/db/schema'
import { TopicMethodSections } from './topic-method-sections'

afterEach(() => {
  cleanup()
})

function makeTopic(
  method: TopicMethod,
  id: number,
  overrides: Partial<Topic> = {},
): Topic {
  return {
    id,
    runId: 1,
    method,
    topicIndex: id,
    label: `${method} topic ${id}`,
    interpretation: `${method} interpretation ${id}`,
    keywords: [`kw-${id}`],
    coherenceScore: 0.5,
    docCount: 10,
    ...overrides,
  }
}

const TOPICS = [
  makeTopic('lda', 1),
  makeTopic('lda_ga', 2),
  makeTopic('full_llm', 3),
]

// Input order differs from topicIndex order so sorting is observable.
const SORTABLE_TOPICS = [
  makeTopic('lda', 3),
  makeTopic('lda', 1),
  makeTopic('lda', 2),
  makeTopic('lda_ga', 5),
  makeTopic('lda_ga', 4),
]

function region(name: string): HTMLElement {
  return screen.getByRole('region', { name })
}

function collapseTriggerIn(regionName: string): HTMLElement {
  const trigger = within(region(regionName))
    .getAllByRole('button')
    .find((button) => button.hasAttribute('aria-expanded'))
  if (!trigger) throw new Error(`No collapse trigger in ${regionName}`)
  return trigger
}

function sortButtonIn(regionName: string): HTMLElement {
  return within(region(regionName)).getByRole('button', { name: /sort by #/i })
}

function topicIndexesIn(regionName: string): string[] {
  return within(region(regionName))
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0]?.textContent ?? '')
}

describe('TopicMethodSections', () => {
  it('renders every method expanded by default', () => {
    render(<TopicMethodSections topics={TOPICS} />)

    const triggers = screen
      .getAllByRole('button')
      .filter((button) => button.hasAttribute('aria-expanded'))
    expect(triggers).toHaveLength(3)
    for (const trigger of triggers) {
      expect(trigger).toHaveAttribute('aria-expanded', 'true')
    }
    expect(screen.getByText('lda topic 1')).toBeInTheDocument()
    expect(screen.getByText('lda_ga topic 2')).toBeInTheDocument()
    expect(screen.getByText('full_llm topic 3')).toBeInTheDocument()
  })

  it('toggles each method independently from its header', () => {
    render(<TopicMethodSections topics={TOPICS} />)

    const ldaTrigger = collapseTriggerIn('LDA topics')
    const ldaGaTrigger = collapseTriggerIn('LDA + GA topics')

    fireEvent.click(ldaTrigger)
    expect(ldaTrigger).toHaveAttribute('aria-expanded', 'false')
    expect(ldaGaTrigger).toHaveAttribute('aria-expanded', 'true')
    expect(screen.queryByText('lda topic 1')).not.toBeInTheDocument()
    expect(screen.getByText('lda_ga topic 2')).toBeInTheDocument()

    fireEvent.click(ldaTrigger)
    expect(ldaTrigger).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('lda topic 1')).toBeInTheDocument()
  })

  it('keeps the header sticky within its own card', () => {
    render(<TopicMethodSections topics={TOPICS} />)

    const header = collapseTriggerIn('LDA topics').closest('.sticky')
    expect(header).not.toBeNull()
    expect(header).toHaveClass('top-12', 'z-10', 'bg-card', 'lg:top-0')
  })

  it('sorts every method section together from the # header', () => {
    render(<TopicMethodSections topics={SORTABLE_TOPICS} />)

    expect(topicIndexesIn('LDA topics')).toEqual(['3', '1', '2'])
    expect(topicIndexesIn('LDA + GA topics')).toEqual(['5', '4'])

    fireEvent.click(sortButtonIn('LDA topics'))

    expect(topicIndexesIn('LDA topics')).toEqual(['1', '2', '3'])
    expect(topicIndexesIn('LDA + GA topics')).toEqual(['4', '5'])
  })

  it('cycles ascending, descending, then the default order', () => {
    render(<TopicMethodSections topics={SORTABLE_TOPICS} />)

    const sortButton = sortButtonIn('LDA topics')

    fireEvent.click(sortButton)
    expect(topicIndexesIn('LDA topics')).toEqual(['1', '2', '3'])

    fireEvent.click(sortButton)
    expect(topicIndexesIn('LDA topics')).toEqual(['3', '2', '1'])

    fireEvent.click(sortButton)
    expect(topicIndexesIn('LDA topics')).toEqual(['3', '1', '2'])
  })

  it('shows a neutral icon when inactive and the matching arrow when active', () => {
    render(<TopicMethodSections topics={SORTABLE_TOPICS} />)

    const sortButton = sortButtonIn('LDA topics')
    const otherSortButton = sortButtonIn('LDA + GA topics')

    expect(sortButton.querySelector('svg')).toHaveClass(
      'lucide-chevrons-up-down',
    )

    fireEvent.click(sortButton)
    expect(sortButton.querySelector('svg')).toHaveClass('lucide-arrow-up')
    // The sort is shared, so every method's # header reflects the same state.
    expect(otherSortButton.querySelector('svg')).toHaveClass('lucide-arrow-up')

    fireEvent.click(sortButton)
    expect(sortButton.querySelector('svg')).toHaveClass('lucide-arrow-down')

    fireEvent.click(sortButton)
    expect(sortButton.querySelector('svg')).toHaveClass(
      'lucide-chevrons-up-down',
    )
  })

  it('exposes the sort direction on the # column header through a real button', () => {
    render(<TopicMethodSections topics={SORTABLE_TOPICS} />)

    const header = within(region('LDA topics')).getAllByRole('columnheader')[0]
    expect(header).toHaveAttribute('aria-sort', 'none')

    const sortButton = within(header).getByRole('button', {
      name: /sort by #/i,
    })
    expect(sortButton.tagName).toBe('BUTTON')

    fireEvent.click(sortButton)
    expect(header).toHaveAttribute('aria-sort', 'ascending')

    fireEvent.click(sortButton)
    expect(header).toHaveAttribute('aria-sort', 'descending')

    fireEvent.click(sortButton)
    expect(header).toHaveAttribute('aria-sort', 'none')
  })

  it('keeps the current sort across collapse and expand', () => {
    render(<TopicMethodSections topics={SORTABLE_TOPICS} />)

    const sortButton = sortButtonIn('LDA topics')
    fireEvent.click(sortButton)
    fireEvent.click(sortButton)
    expect(topicIndexesIn('LDA topics')).toEqual(['3', '2', '1'])

    const trigger = collapseTriggerIn('LDA topics')
    fireEvent.click(trigger)
    expect(screen.queryByText('lda topic 1')).not.toBeInTheDocument()

    fireEvent.click(trigger)
    expect(topicIndexesIn('LDA topics')).toEqual(['3', '2', '1'])
  })

  it('leaves counts and empty states unchanged when sorting', () => {
    render(<TopicMethodSections topics={SORTABLE_TOPICS} />)

    fireEvent.click(sortButtonIn('LDA topics'))

    expect(screen.getByText('3 topics')).toBeInTheDocument()
    expect(screen.getByText('2 topics')).toBeInTheDocument()
    expect(screen.getByText('No topics for this method.')).toBeInTheDocument()
  })
})
