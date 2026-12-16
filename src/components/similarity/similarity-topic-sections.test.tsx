import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { SimilarityRunDetail } from '@/server/similarity-runs-core'
import { SimilarityTopicSections } from './similarity-topic-sections'

function makeRun(overrides: Partial<SimilarityRunDetail> = {}): SimilarityRunDetail {
  return {
    id: 1,
    createdAt: new Date('2026-03-15T10:30:00.000Z'),
    notebook: 'similarity_analysis.ipynb',
    notebookVersion: 'v9',
    topicRunId: 5,
    method: 'lda',
    titleLanguage: 'indonesian',
    kTop: 10,
    configHash: 'abc123',
    notes: null,
    topicPriors: [{ topicId: 10, prior: 0.15 }],
    params: {},
    metrics: {},
    topicRunSaranCount: 100,
    topicRunNumTopics: 10,
    topics: [
      {
        id: 10,
        runId: 5,
        method: 'lda',
        topicIndex: 1,
        label: 'Urban Mobility',
        interpretation: 'First topic interpretation',
        keywords: ['warga', 'jalan'],
        coherenceScore: 0.42,
        docCount: 12,
        prior: 0.15,
        topLecturers: [],
      },
    ],
    ...overrides,
  }
}

describe('SimilarityTopicSections', () => {
  afterEach(() => {
    cleanup()
  })

  it('shows the topic label in the card header instead of the Topic N string', () => {
    render(<SimilarityTopicSections run={makeRun()} />)

    expect(screen.getAllByText('Urban Mobility')[0]).toBeVisible()
    expect(screen.queryByText('Topic 1')).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Topic 1' })).toBeInTheDocument()
  })

  it('does not repeat the label as a field in the card body and still shows the interpretation', () => {
    render(<SimilarityTopicSections run={makeRun()} />)

    expect(screen.queryByText('Label')).not.toBeInTheDocument()
    expect(screen.getByText('First topic interpretation')).toBeVisible()
    expect(screen.getByText('warga')).toBeVisible()
  })

  it('renders a multi-line interpretation as one paragraph without the Interpretation term', () => {
    const interpretation =
      'First line of interpretation.\nSecond line of interpretation.'
    const baseTopic = makeRun().topics[0]

    render(
      <SimilarityTopicSections
        run={makeRun({ topics: [{ ...baseTopic, interpretation }] })}
      />,
    )

    expect(screen.queryByText('Interpretation')).not.toBeInTheDocument()

    const paragraph = screen.getByText(/First line of interpretation\./)
    expect(paragraph.tagName).toBe('P')
    expect(paragraph.textContent).toBe(interpretation)
  })
})
