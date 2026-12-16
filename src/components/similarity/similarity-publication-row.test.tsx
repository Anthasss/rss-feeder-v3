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
    expect(row.getByText('0.8421')).toBeVisible()
  })
})
