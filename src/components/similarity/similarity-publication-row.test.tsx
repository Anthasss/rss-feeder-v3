import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { SimilaritySupportingPublication } from '@/server/similarity-runs-core'
import { SimilarityPublicationRow } from './similarity-publication-row'

function makePublication(
  overrides: Partial<SimilaritySupportingPublication> = {},
): SimilaritySupportingPublication {
  return {
    position: 1,
    publicationId: 42,
    title: 'Urban mobility patterns in Jakarta',
    url: null,
    year: 2021,
    similarityScore: 0.84213,
    ...overrides,
  }
}

describe('SimilarityPublicationRow', () => {
  afterEach(() => {
    cleanup()
  })

  it('renders the position, title and four-decimal score together in one row', () => {
    render(
      <ul>
        <SimilarityPublicationRow publication={makePublication()} />
      </ul>,
    )

    const row = within(screen.getByRole('listitem'))

    expect(row.getByText('P1')).toBeVisible()
    expect(
      row.getByText('Urban mobility patterns in Jakarta'),
    ).toBeVisible()
    expect(row.getByText('2021')).toBeVisible()
    expect(row.getByText('0.8421')).toBeVisible()
  })

  it('keeps both scores visible when a long title sits beside a short one', () => {
    const longTitle =
      'A longitudinal investigation of urban mobility, air quality and ' +
      'commuting behaviour across rapidly growing metropolitan regions ' +
      'with an unusually-long-unbroken-token-that-cannot-wrap-normally'

    render(
      <ul>
        <SimilarityPublicationRow
          publication={makePublication({
            position: 1,
            title: longTitle,
            similarityScore: 0.91234,
          })}
        />
        <SimilarityPublicationRow
          publication={makePublication({
            position: 2,
            publicationId: 43,
            title: 'Short title',
            similarityScore: 0.43219,
          })}
        />
      </ul>,
    )

    const rows = screen.getAllByRole('listitem')
    expect(rows).toHaveLength(2)

    expect(within(rows[0]).getByText(longTitle)).toBeVisible()
    expect(within(rows[0]).getByText('0.9123')).toBeVisible()

    expect(within(rows[1]).getByText('Short title')).toBeVisible()
    expect(within(rows[1]).getByText('0.4322')).toBeVisible()
  })
})
