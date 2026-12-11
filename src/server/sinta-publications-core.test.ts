import { describe, expect, it, beforeEach } from 'vitest'
import {
  createInMemoryPublicationsRepo,
  type SintaPublicationsRepository,
} from './sinta-authors-core'

// Define interfaces locally for the test
interface SintaPublication {
  id: number
  authorId: number
  sintaId: number
  authorName: string
  department: string | null
  source: string | null
  title: string
  year: number | null
  venue: string | null
  cited: string | null
  quartile: string | null
  url: string | null
  meta: string | null
  page: number | null
  createdAt: Date
  updatedAt: Date
}

describe('SINTA Publications Repository', () => {
  let repo: SintaPublicationsRepository

  beforeEach(async () => {
    // In a real scenario, this would be a mock or a clean DB
    repo = createInMemoryPublicationsRepo()
  })

  it('lists publications by authorId, paginated and ordered by year desc', async () => {
    const authorId = 1
    await repo.bulkInsertPublications([
      { authorId, sintaId: 101, authorName: 'A', department: 'D', title: 'Pub 1', year: 2020, venue: 'V', cited: '1', quartile: 'Q1', url: 'http://a.com', meta: null, page: 1 },
      { authorId, sintaId: 102, authorName: 'A', department: 'D', title: 'Pub 2', year: 2022, venue: 'V', cited: '1', quartile: 'Q1', url: 'http://a.com', meta: null, page: 1 },
      { authorId, sintaId: 103, authorName: 'A', department: 'D', title: 'Pub 3', year: 2021, venue: 'V', cited: '1', quartile: 'Q1', url: 'http://a.com', meta: null, page: 1 },
    ])

    const result = await repo.listPublicationsByAuthorId({ authorId, limit: 2, offset: 0 })
    
    expect(result.items).toHaveLength(2)
    expect(result.items[0].year).toBe(2022)
    expect(result.items[1].year).toBe(2021)
    expect(result.totalCount).toBe(3)
  })

  it('truncates all publications', async () => {
    const authorId = 1
    await repo.bulkInsertPublications([
      { authorId, sintaId: 101, authorName: 'A', department: 'D', title: 'Pub 1', year: 2020, venue: 'V', cited: '1', quartile: 'Q1', url: 'http://a.com', meta: null, page: 1 },
    ])
    
    await repo.truncatePublications()
    
    const result = await repo.listPublicationsByAuthorId({ authorId, limit: 10, offset: 0 })
    expect(result.items).toHaveLength(0)
    expect(result.totalCount).toBe(0)
  })

  it('tracks publication import history', async () => {
    const record = await repo.createPublicationImport({ rowCount: 50, status: 'success' })
    expect(record.rowCount).toBe(50)
    expect(record.status).toBe('success')
  })
})
