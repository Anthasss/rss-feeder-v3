import { describe, expect, it } from 'vitest'
import type { Topic } from '@/db/schema'
import { buildTopicCoherenceData } from './topic-coherence-chart'

function makeTopic(overrides: Partial<Topic> = {}): Topic {
  return {
    id: 1,
    runId: 1,
    method: 'lda',
    topicIndex: 1,
    label: 'Topic 1',
    interpretation: '',
    keywords: [],
    coherenceScore: 0.5,
    docCount: 1,
    ...overrides,
  }
}

describe('buildTopicCoherenceData', () => {
  it('groups LDA scores and GA gains by topic index in ascending order', () => {
    const rows = buildTopicCoherenceData([
      makeTopic({ id: 1, method: 'lda', topicIndex: 2, coherenceScore: 0.2 }),
      makeTopic({ id: 2, method: 'lda_ga', topicIndex: 1, coherenceScore: 0.6 }),
      makeTopic({ id: 3, method: 'lda', topicIndex: 1, coherenceScore: 0.4 }),
    ])

    expect(rows).toEqual([
      { topic: 'T1', lda: 0.4, gain: expect.closeTo(0.2) },
      { topic: 'T2', lda: 0.2, gain: null },
    ])
  })

  it('ignores full LLM topics and keeps missing coherence scores null', () => {
    const rows = buildTopicCoherenceData([
      makeTopic({
        id: 1,
        method: 'full_llm',
        topicIndex: 1,
        coherenceScore: 0.9,
      }),
      makeTopic({ id: 2, method: 'lda', topicIndex: 1, coherenceScore: null }),
    ])

    expect(rows).toEqual([{ topic: 'T1', lda: null, gain: null }])
  })

  it('uses the LDA + GA score as the gain when LDA is missing', () => {
    const rows = buildTopicCoherenceData([
      makeTopic({ method: 'lda_ga', topicIndex: 1, coherenceScore: 0.6 }),
    ])

    expect(rows).toEqual([{ topic: 'T1', lda: null, gain: 0.6 }])
  })

  it('keeps a negative gain when LDA + GA scores lower than LDA', () => {
    const rows = buildTopicCoherenceData([
      makeTopic({ id: 1, method: 'lda', topicIndex: 1, coherenceScore: 0.5 }),
      makeTopic({ id: 2, method: 'lda_ga', topicIndex: 1, coherenceScore: 0.4 }),
    ])

    expect(rows[0].gain).toBeCloseTo(-0.1)
  })

  it('returns an empty list when no LDA or LDA + GA topics exist', () => {
    expect(buildTopicCoherenceData([])).toEqual([])
  })
})
