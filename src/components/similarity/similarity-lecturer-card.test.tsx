import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { SimilarityRankingLecturer } from '@/server/similarity-runs-core'
import { SimilarityLecturerCard } from './similarity-lecturer-card'

function makeLecturer(
  overrides: Partial<SimilarityRankingLecturer> = {},
): SimilarityRankingLecturer {
  return {
    rank: 1,
    authorId: 10,
    name: 'Dr. Ani',
    department: 'Sistem Informasi',
    shrunkScore: 0.8712,
    supportingPublications: [],
    ...overrides,
  }
}

function renderLecturer(lecturer: SimilarityRankingLecturer) {
  render(
    <ol>
      <SimilarityLecturerCard lecturer={lecturer} />
    </ol>,
  )
  const entry = screen.getByText(lecturer.name).closest('li')
  if (!entry) {
    throw new Error('lecturer entry not found')
  }
  return entry
}

describe('SimilarityLecturerCard', () => {
  afterEach(() => {
    cleanup()
  })

  it('shows the rank as a bare number without a # prefix', () => {
    const entry = renderLecturer(makeLecturer({ rank: 3 }))

    expect(within(entry).getByText('3')).toBeInTheDocument()
    expect(entry).not.toHaveTextContent('#')
  })

  it('keeps the lecturer header and supporting publications alongside the rank', () => {
    const entry = renderLecturer(
      makeLecturer({
        supportingPublications: [
          {
            position: 1,
            publicationId: 201,
            title: 'Judul Publikasi',
            url: 'https://example.com/pub-201',
            year: 2020,
            similarityScore: 0.8123,
          },
        ],
      }),
    )

    expect(within(entry).getByText('Dr. Ani')).toBeInTheDocument()
    expect(within(entry).getByText('Sistem Informasi')).toBeInTheDocument()
    expect(within(entry).getByText('0.8712')).toBeInTheDocument()
    expect(within(entry).getAllByText('1')).toHaveLength(1)
    expect(entry).not.toHaveTextContent(/#\s*\d/)
    expect(
      within(entry).getByRole('list', { name: /supporting publications/i }),
    ).toBeInTheDocument()
    expect(within(entry).getByText('Judul Publikasi')).toBeInTheDocument()
    expect(within(entry).getByText('0.8123')).toBeInTheDocument()
  })
})
