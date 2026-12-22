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

// Coherence/document-count values chosen to exercise null placement and ties.
// LDA input order: 4, 2, 6, 1, 5, 3 (topicIndex order differs from it).
const SORTABLE_SCORE_TOPICS = [
  makeTopic('lda', 4, { coherenceScore: 0.5, docCount: 5 }),
  makeTopic('lda', 2, { coherenceScore: null, docCount: 5 }),
  makeTopic('lda', 6, { coherenceScore: 0.1, docCount: 20 }),
  makeTopic('lda', 1, { coherenceScore: 0.5, docCount: 10 }),
  makeTopic('lda', 5, { coherenceScore: null, docCount: null }),
  makeTopic('lda', 3, { coherenceScore: 0.9, docCount: 20 }),
  makeTopic('lda_ga', 9, { coherenceScore: null, docCount: null }),
  makeTopic('lda_ga', 7, { coherenceScore: null, docCount: null }),
  makeTopic('lda_ga', 8, { coherenceScore: null, docCount: null }),
]

const DEFAULT_LDA_ORDER = ['4', '2', '6', '1', '5', '3']
const DEFAULT_LDA_GA_ORDER = ['9', '7', '8']
const COHERENCE_DESC_ORDER = ['3', '1', '4', '6', '2', '5']
const COHERENCE_ASC_ORDER = ['6', '1', '4', '3', '2', '5']
const DOCS_DESC_ORDER = ['3', '6', '1', '2', '4', '5']
const DOCS_ASC_ORDER = ['2', '4', '1', '3', '6', '5']

const COHERENCE_COLUMN = 4
const DOCS_COLUMN = 5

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

function sortButtonFor(
  regionName: string,
  column: '#' | 'Coherence' | 'Docs',
): HTMLElement {
  const pattern =
    column === '#'
      ? /sort by #/i
      : new RegExp(`sort by ${column}`, 'i')
  return within(region(regionName)).getByRole('button', { name: pattern })
}

function columnHeaderIn(regionName: string, index: number): HTMLElement {
  return within(region(regionName)).getAllByRole('columnheader')[index]
}

function cellTextByTopicIn(
  regionName: string,
  columnIndex: number,
): Map<string, string> {
  const entries = within(region(regionName))
    .getAllByRole('row')
    .slice(1)
    .map((row) => {
      const cells = within(row).getAllByRole('cell')
      return [
        cells[0]?.textContent ?? '',
        cells[columnIndex]?.textContent ?? '',
      ] as const
    })
  return new Map(entries)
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

  it('sorts every section by coherence descending on the first click', () => {
    render(<TopicMethodSections topics={SORTABLE_SCORE_TOPICS} />)

    expect(topicIndexesIn('LDA topics')).toEqual(DEFAULT_LDA_ORDER)
    expect(topicIndexesIn('LDA + GA topics')).toEqual(DEFAULT_LDA_GA_ORDER)

    fireEvent.click(sortButtonFor('LDA topics', 'Coherence'))

    expect(topicIndexesIn('LDA topics')).toEqual(COHERENCE_DESC_ORDER)
    // Every coherence value is null here, so the group falls back to # ascending.
    expect(topicIndexesIn('LDA + GA topics')).toEqual(['7', '8', '9'])
  })

  it('cycles coherence descending, ascending, then the default order', () => {
    render(<TopicMethodSections topics={SORTABLE_SCORE_TOPICS} />)

    const button = sortButtonFor('LDA topics', 'Coherence')

    fireEvent.click(button)
    expect(topicIndexesIn('LDA topics')).toEqual(COHERENCE_DESC_ORDER)

    fireEvent.click(button)
    expect(topicIndexesIn('LDA topics')).toEqual(COHERENCE_ASC_ORDER)

    fireEvent.click(button)
    expect(topicIndexesIn('LDA topics')).toEqual(DEFAULT_LDA_ORDER)

    fireEvent.click(button)
    expect(topicIndexesIn('LDA topics')).toEqual(COHERENCE_DESC_ORDER)
  })

  it('sorts by document count with the same descending-first cycle', () => {
    render(<TopicMethodSections topics={SORTABLE_SCORE_TOPICS} />)

    const button = sortButtonFor('LDA topics', 'Docs')

    fireEvent.click(button)
    expect(topicIndexesIn('LDA topics')).toEqual(DOCS_DESC_ORDER)

    fireEvent.click(button)
    expect(topicIndexesIn('LDA topics')).toEqual(DOCS_ASC_ORDER)

    fireEvent.click(button)
    expect(topicIndexesIn('LDA topics')).toEqual(DEFAULT_LDA_ORDER)
  })

  it('keeps null coherence and null document counts last in both directions', () => {
    render(<TopicMethodSections topics={SORTABLE_SCORE_TOPICS} />)

    fireEvent.click(sortButtonFor('LDA topics', 'Coherence'))
    let coherence = cellTextByTopicIn('LDA topics', COHERENCE_COLUMN)
    expect(coherence.get('2')).toBe('—')
    expect(coherence.get('5')).toBe('—')
    expect(topicIndexesIn('LDA topics').slice(-2)).toEqual(['2', '5'])

    fireEvent.click(sortButtonFor('LDA topics', 'Coherence'))
    coherence = cellTextByTopicIn('LDA topics', COHERENCE_COLUMN)
    expect(coherence.get('2')).toBe('—')
    expect(coherence.get('5')).toBe('—')
    expect(topicIndexesIn('LDA topics').slice(-2)).toEqual(['2', '5'])

    fireEvent.click(sortButtonFor('LDA topics', 'Docs'))
    expect(topicIndexesIn('LDA topics').slice(-1)).toEqual(['5'])
    expect(cellTextByTopicIn('LDA topics', DOCS_COLUMN).get('5')).toBe('—')

    fireEvent.click(sortButtonFor('LDA topics', 'Docs'))
    expect(topicIndexesIn('LDA topics').slice(-1)).toEqual(['5'])
  })

  it('breaks value ties by topic number ascending in both directions', () => {
    render(<TopicMethodSections topics={SORTABLE_SCORE_TOPICS} />)

    const coherenceButton = sortButtonFor('LDA topics', 'Coherence')

    fireEvent.click(coherenceButton)
    // 0.5 is shared by topics 1 and 4; the all-null group is 2 and 5.
    let order = topicIndexesIn('LDA topics')
    expect(order.indexOf('1')).toBeLessThan(order.indexOf('4'))
    expect(order.indexOf('2')).toBeLessThan(order.indexOf('5'))

    fireEvent.click(coherenceButton)
    order = topicIndexesIn('LDA topics')
    expect(order.indexOf('1')).toBeLessThan(order.indexOf('4'))
    expect(order.indexOf('2')).toBeLessThan(order.indexOf('5'))

    const docsButton = sortButtonFor('LDA topics', 'Docs')

    fireEvent.click(docsButton)
    // 20 is shared by topics 3 and 6; 5 by topics 2 and 4.
    order = topicIndexesIn('LDA topics')
    expect(order.indexOf('3')).toBeLessThan(order.indexOf('6'))
    expect(order.indexOf('2')).toBeLessThan(order.indexOf('4'))

    fireEvent.click(docsButton)
    order = topicIndexesIn('LDA topics')
    expect(order.indexOf('3')).toBeLessThan(order.indexOf('6'))
    expect(order.indexOf('2')).toBeLessThan(order.indexOf('4'))
  })

  it('shares coherence and docs icons and aria-sort across every section', () => {
    render(<TopicMethodSections topics={SORTABLE_SCORE_TOPICS} />)

    for (const regionName of ['LDA topics', 'LDA + GA topics']) {
      expect(columnHeaderIn(regionName, COHERENCE_COLUMN)).toHaveAttribute(
        'aria-sort',
        'none',
      )
      expect(
        sortButtonFor(regionName, 'Coherence').querySelector('svg'),
      ).toHaveClass('lucide-chevrons-up-down')
    }

    const coherenceButton = sortButtonFor('LDA topics', 'Coherence')
    fireEvent.click(coherenceButton)

    for (const regionName of ['LDA topics', 'LDA + GA topics']) {
      expect(columnHeaderIn(regionName, COHERENCE_COLUMN)).toHaveAttribute(
        'aria-sort',
        'descending',
      )
      expect(
        sortButtonFor(regionName, 'Coherence').querySelector('svg'),
      ).toHaveClass('lucide-arrow-down')
      // The # column is no longer the active sort.
      expect(columnHeaderIn(regionName, 0)).toHaveAttribute('aria-sort', 'none')
    }

    fireEvent.click(coherenceButton)
    for (const regionName of ['LDA topics', 'LDA + GA topics']) {
      expect(columnHeaderIn(regionName, COHERENCE_COLUMN)).toHaveAttribute(
        'aria-sort',
        'ascending',
      )
      expect(
        sortButtonFor(regionName, 'Coherence').querySelector('svg'),
      ).toHaveClass('lucide-arrow-up')
    }

    fireEvent.click(coherenceButton)
    for (const regionName of ['LDA topics', 'LDA + GA topics']) {
      expect(columnHeaderIn(regionName, COHERENCE_COLUMN)).toHaveAttribute(
        'aria-sort',
        'none',
      )
      expect(
        sortButtonFor(regionName, 'Coherence').querySelector('svg'),
      ).toHaveClass('lucide-chevrons-up-down')
    }
  })

  it('starts a newly selected column at its own first direction', () => {
    render(<TopicMethodSections topics={SORTABLE_SCORE_TOPICS} />)

    fireEvent.click(sortButtonFor('LDA topics', '#'))
    expect(columnHeaderIn('LDA topics', 0)).toHaveAttribute(
      'aria-sort',
      'ascending',
    )

    fireEvent.click(sortButtonFor('LDA topics', 'Coherence'))
    expect(topicIndexesIn('LDA topics')).toEqual(COHERENCE_DESC_ORDER)
    expect(columnHeaderIn('LDA topics', 0)).toHaveAttribute('aria-sort', 'none')
  })

  it('keeps label, interpretation and keywords non-sortable', () => {
    render(<TopicMethodSections topics={SORTABLE_SCORE_TOPICS} />)

    for (const index of [1, 2, 3]) {
      const header = columnHeaderIn('LDA topics', index)
      expect(within(header).queryByRole('button')).not.toBeInTheDocument()
    }
  })
})
