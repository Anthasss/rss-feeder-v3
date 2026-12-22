import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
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

describe('TopicMethodSections', () => {
  it('renders every method expanded by default', () => {
    render(<TopicMethodSections topics={TOPICS} />)

    const triggers = screen.getAllByRole('button')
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

    const [ldaTrigger, ldaGaTrigger] = screen.getAllByRole('button')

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

    const header = screen.getAllByRole('button')[0].closest('.sticky')
    expect(header).not.toBeNull()
    expect(header).toHaveClass('top-12', 'z-10', 'bg-card', 'lg:top-0')
  })
})
