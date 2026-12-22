import { describe, expect, it } from 'vitest'
import type { SintaAuthor, SintaImport, SintaImportStatus } from '@/db/schema'
import {
  createInMemoryPublicationsRepo,
  escapeLikePattern,
  listAllSintaPublications,
  listSintaPublicationFilterOptions,
  type NewSintaPublicationInput,
} from './sinta-authors-core'

interface SintaAuthorsRepository {
  listAuthors: (filters: SintaAuthorsListFilters) => Promise<{
    items: SintaAuthor[]
    totalCount: number
  }>
  bulkInsertAuthors: (authors: NewSintaAuthorInput[]) => Promise<number>
  truncateAuthors: () => Promise<void>
  getLastImport: () => Promise<SintaImport | null>
  createImport: (input: CreateImportInput) => Promise<SintaImport>
}

interface SintaAuthorsListFilters {
  query?: string
  department?: string
  sortBy?: 'name' | 'department' | 'sinta_id'
  sortOrder?: 'asc' | 'desc'
  limit: number
  offset: number
}

interface NewSintaAuthorInput {
  name: string
  department: string
  sintaId: number
}

interface CreateImportInput {
  rowCount: number
  status: SintaImportStatus
  errorMessage?: string | null
}

function createInMemoryRepo(): SintaAuthorsRepository {
  const authorsStore = new Map<number, SintaAuthor>()
  let nextAuthorId = 1
  const importsStore = new Map<number, SintaImport>()
  let nextImportId = 1
  let importTimestamp = Date.now()

  return {
    async listAuthors(filters) {
      let items = [...authorsStore.values()]

      if (filters.query) {
        const pattern = filters.query.toLowerCase()
        items = items.filter((a) =>
          a.name.toLowerCase().includes(pattern),
        )
      }
      if (filters.department) {
        items = items.filter((a) => a.department === filters.department)
      }

      const sortBy = filters.sortBy ?? 'name'
      const sortOrder = filters.sortOrder ?? 'asc'
      const getSortValue = (item: SintaAuthor, key: string) => {
        if (key === 'sinta_id') return item.sintaId
        return item[key as keyof SintaAuthor]
      }
      items.sort((a, b) => {
        const aVal = getSortValue(a, sortBy)
        const bVal = getSortValue(b, sortBy)
        const cmp = aVal < bVal ? -1 : aVal > bVal ? 1 : 0
        return sortOrder === 'asc' ? cmp : -cmp
      })

      const totalCount = items.length
      items = items.slice(filters.offset, filters.offset + filters.limit)

      return { items, totalCount }
    },

    async bulkInsertAuthors(authors) {
      for (const author of authors) {
        const now = new Date()
        const record: SintaAuthor = {
          id: nextAuthorId++,
          name: author.name,
          department: author.department,
          sintaId: author.sintaId,
          createdAt: now,
          updatedAt: now,
        }
        authorsStore.set(record.id, record)
      }
      return authors.length
    },

    async truncateAuthors() {
      authorsStore.clear()
      nextAuthorId = 1
    },

    async getLastImport() {
      const imports = [...importsStore.values()]
        .sort((a, b) => b.importedAt.getTime() - a.importedAt.getTime())
      return imports[0] ?? null
    },

    async createImport(input) {
      importTimestamp += 1
      const record: SintaImport = {
        id: nextImportId++,
        importedAt: new Date(importTimestamp),
        rowCount: input.rowCount,
        status: input.status,
        errorMessage: input.errorMessage ?? null,
      }
      importsStore.set(record.id, record)
      return record
    },
  }
}

describe('SINTA Authors core', () => {
  it('lists authors with pagination', async () => {
    const repo = createInMemoryRepo()
    await repo.bulkInsertAuthors([
      { name: 'Author A', department: 'Dept 1', sintaId: 1001 },
      { name: 'Author B', department: 'Dept 2', sintaId: 1002 },
      { name: 'Author C', department: 'Dept 1', sintaId: 1003 },
    ])

    const result = await repo.listAuthors({
      query: '',
      department: undefined,
      sortBy: 'name',
      sortOrder: 'asc',
      limit: 2,
      offset: 0,
    })

    expect(result.items).toHaveLength(2)
    expect(result.totalCount).toBe(3)
    expect(result.items[0].name).toBe('Author A')
    expect(result.items[1].name).toBe('Author B')
  })

  it('filters authors by name query (case-insensitive)', async () => {
    const repo = createInMemoryRepo()
    await repo.bulkInsertAuthors([
      { name: 'John Doe', department: 'Dept 1', sintaId: 1001 },
      { name: 'Jane Smith', department: 'Dept 1', sintaId: 1002 },
      { name: 'Bob Wilson', department: 'Dept 2', sintaId: 1003 },
    ])

    const result = await repo.listAuthors({
      query: 'john',
      department: undefined,
      sortBy: 'name',
      sortOrder: 'asc',
      limit: 10,
      offset: 0,
    })

    expect(result.items).toHaveLength(1)
    expect(result.items[0].name).toBe('John Doe')
  })

  it('filters authors by department', async () => {
    const repo = createInMemoryRepo()
    await repo.bulkInsertAuthors([
      { name: 'Author A', department: 'Computer Science', sintaId: 1001 },
      { name: 'Author B', department: 'Mathematics', sintaId: 1002 },
      { name: 'Author C', department: 'Computer Science', sintaId: 1003 },
    ])

    const result = await repo.listAuthors({
      query: '',
      department: 'Computer Science',
      sortBy: 'name',
      sortOrder: 'asc',
      limit: 10,
      offset: 0,
    })

    expect(result.items).toHaveLength(2)
    expect(result.items.every((a) => a.department === 'Computer Science')).toBe(true)
  })

  it('sorts authors by different columns', async () => {
    const repo = createInMemoryRepo()
    await repo.bulkInsertAuthors([
      { name: 'Z Author', department: 'A Dept', sintaId: 3000 },
      { name: 'A Author', department: 'Z Dept', sintaId: 1000 },
    ])

    const byName = await repo.listAuthors({
      query: '',
      department: undefined,
      sortBy: 'name',
      sortOrder: 'asc',
      limit: 10,
      offset: 0,
    })
    expect(byName.items[0].name).toBe('A Author')

    const bySintaId = await repo.listAuthors({
      query: '',
      department: undefined,
      sortBy: 'sinta_id',
      sortOrder: 'desc',
      limit: 10,
      offset: 0,
    })
    expect(bySintaId.items[0].sintaId).toBe(3000)
  })

  it('truncates and bulk inserts authors', async () => {
    const repo = createInMemoryRepo()
    await repo.bulkInsertAuthors([
      { name: 'Old Author', department: 'Old Dept', sintaId: 9999 },
    ])

    const inserted = await repo.truncateAuthors()
    expect(inserted).toBeUndefined()

    const count = await repo.bulkInsertAuthors([
      { name: 'New Author 1', department: 'New Dept', sintaId: 1001 },
      { name: 'New Author 2', department: 'New Dept', sintaId: 1002 },
    ])
    expect(count).toBe(2)

    const result = await repo.listAuthors({
      query: '',
      department: undefined,
      sortBy: 'name',
      sortOrder: 'asc',
      limit: 10,
      offset: 0,
    })
    expect(result.items).toHaveLength(2)
    expect(result.items[0].name).toBe('New Author 1')
  })

  it('tracks import history with status', async () => {
    const repo = createInMemoryRepo()

    await repo.createImport({ rowCount: 100, status: 'success', errorMessage: null })
    await repo.createImport({ rowCount: 0, status: 'error', errorMessage: 'CSV parse failed' })

    const lastImport = await repo.getLastImport()
    expect(lastImport).not.toBeNull()
    expect(lastImport?.rowCount).toBe(0)
    expect(lastImport?.status).toBe('error')
    expect(lastImport?.errorMessage).toBe('CSV parse failed')
  })
})

function makePublicationInput(
  index: number,
  overrides: Partial<NewSintaPublicationInput> = {},
): NewSintaPublicationInput {
  return {
    authorId: index,
    sintaId: 1000 + index,
    authorName: `Author ${String(index).padStart(2, '0')}`,
    title: `Publication ${index}`,
    year: 2020,
    ...overrides,
  }
}

describe('listAllSintaPublications', () => {
  it('paginates publications and reports the total count', async () => {
    const repo = createInMemoryPublicationsRepo()
    await repo.bulkInsertPublications(
      Array.from({ length: 30 }, (_, index) => makePublicationInput(index + 1)),
    )

    const firstPage = await listAllSintaPublications(
      { page: 1, pageSize: 25 },
      { repo },
    )
    expect(firstPage.items).toHaveLength(25)
    expect(firstPage.totalCount).toBe(30)
    expect(firstPage.page).toBe(1)
    expect(firstPage.pageSize).toBe(25)
    expect(firstPage.totalPages).toBe(2)

    const secondPage = await listAllSintaPublications(
      { page: 2, pageSize: 25 },
      { repo },
    )
    expect(secondPage.items).toHaveLength(5)
    expect(secondPage.totalCount).toBe(30)
    expect(secondPage.page).toBe(2)
    expect(secondPage.totalPages).toBe(2)

    const beyondLastPage = await listAllSintaPublications(
      { page: 3, pageSize: 25 },
      { repo },
    )
    expect(beyondLastPage.items).toHaveLength(5)
    expect(beyondLastPage.page).toBe(2)
    expect(beyondLastPage.totalCount).toBe(30)
    expect(beyondLastPage.totalPages).toBe(2)
  })

  it('falls back to the first page when the requested page is beyond an empty result', async () => {
    const repo = createInMemoryPublicationsRepo()

    const result = await listAllSintaPublications(
      { page: 7, pageSize: 25 },
      { repo },
    )

    expect(result.items).toHaveLength(0)
    expect(result.page).toBe(1)
    expect(result.totalCount).toBe(0)
    expect(result.totalPages).toBe(0)
  })

  it('paginates filtered results with the filtered total count', async () => {
    const repo = createInMemoryPublicationsRepo()
    await repo.bulkInsertPublications(
      Array.from({ length: 7 }, (_, index) =>
        makePublicationInput(index + 1, {
          department:
            index < 5 ? 'Computer Science' : 'Mathematics',
          year: 2020 + (index % 3),
        }),
      ),
    )

    const firstPage = await listAllSintaPublications(
      { department: 'Computer Science', page: 1, pageSize: 2 },
      { repo },
    )
    expect(firstPage.items).toHaveLength(2)
    expect(firstPage.totalCount).toBe(5)
    expect(firstPage.totalPages).toBe(3)

    const thirdPage = await listAllSintaPublications(
      { department: 'Computer Science', page: 3, pageSize: 2 },
      { repo },
    )
    expect(thirdPage.items).toHaveLength(1)
    expect(thirdPage.totalCount).toBe(5)
  })

  it('reports distinct departments and years across all publications', async () => {
    const repo = createInMemoryPublicationsRepo()
    await repo.bulkInsertPublications([
      makePublicationInput(1, { department: 'Computer Science', year: 2021 }),
      makePublicationInput(2, { department: 'Mathematics', year: 2020 }),
      makePublicationInput(3, { department: 'Computer Science', year: 2021 }),
      makePublicationInput(4, { department: null, year: null }),
    ])

    const options = await listSintaPublicationFilterOptions({ repo })

    expect(options.departments).toEqual(['Computer Science', 'Mathematics'])
    expect(options.years).toEqual([2021, 2020])
  })

  it('sorts by author, year, and department in both directions with a stable id tiebreaker', async () => {
    const repo = createInMemoryPublicationsRepo()
    await repo.bulkInsertPublications([
      makePublicationInput(1, {
        authorName: 'Beta',
        department: 'Mathematics',
        year: 2020,
      }),
      makePublicationInput(2, {
        authorName: 'Alpha',
        department: 'Physics',
        year: 2022,
      }),
      makePublicationInput(3, {
        authorName: 'Beta',
        department: 'Computer Science',
        year: 2021,
      }),
      makePublicationInput(4, {
        authorName: 'Alpha',
        department: 'Mathematics',
        year: 2022,
      }),
      makePublicationInput(5, {
        authorName: 'Gamma',
        department: null,
        year: null,
      }),
    ])

    async function ids(sortBy: 'author' | 'year' | 'department', sortOrder: 'asc' | 'desc') {
      const result = await listAllSintaPublications(
        { sortBy, sortOrder },
        { repo },
      )
      return result.items.map((item) => item.id)
    }

    expect(await ids('author', 'asc')).toEqual([2, 4, 1, 3, 5])
    expect(await ids('author', 'desc')).toEqual([5, 1, 3, 2, 4])
    expect(await ids('year', 'asc')).toEqual([1, 3, 2, 4, 5])
    expect(await ids('year', 'desc')).toEqual([2, 4, 3, 1, 5])
    expect(await ids('department', 'asc')).toEqual([3, 1, 4, 2, 5])
    expect(await ids('department', 'desc')).toEqual([2, 1, 4, 3, 5])
  })

  it('filters by department and year', async () => {
    const repo = createInMemoryPublicationsRepo()
    await repo.bulkInsertPublications([
      makePublicationInput(1, { department: 'Computer Science', year: 2020 }),
      makePublicationInput(2, { department: 'Mathematics', year: 2020 }),
      makePublicationInput(3, { department: 'Computer Science', year: 2021 }),
      makePublicationInput(4, { department: null, year: null }),
    ])

    const byDepartment = await listAllSintaPublications(
      { department: 'Computer Science' },
      { repo },
    )
    expect(byDepartment.items.map((item) => item.id)).toEqual([1, 3])
    expect(byDepartment.totalCount).toBe(2)

    const byYear = await listAllSintaPublications({ year: 2020 }, { repo })
    expect(byYear.items.map((item) => item.id)).toEqual([1, 2])

    const combined = await listAllSintaPublications(
      { department: 'Computer Science', year: 2021 },
      { repo },
    )
    expect(combined.items.map((item) => item.id)).toEqual([3])
  })

  it('searches title variants and author name case-insensitively', async () => {
    const repo = createInMemoryPublicationsRepo()
    await repo.bulkInsertPublications([
      makePublicationInput(1, { title: 'Deep Learning for RSS', authorName: 'Alice' }),
      makePublicationInput(2, {
        title: 'Other Work',
        titleIndonesian: 'Pembelajaran Deep',
        authorName: 'Bob',
      }),
      makePublicationInput(3, {
        title: 'Third Work',
        titleEnglish: 'A Deep Survey',
        authorName: 'Carol',
      }),
      makePublicationInput(4, { title: 'Fourth Work', authorName: 'Deepak Kumar' }),
      makePublicationInput(5, { title: 'Nothing Relevant', authorName: 'Zed' }),
    ])

    const result = await listAllSintaPublications({ query: 'DEEP' }, { repo })

    expect(result.items.map((item) => item.id)).toEqual([1, 2, 3, 4])
    expect(result.totalCount).toBe(4)
  })

  it('treats LIKE wildcards in the search text as literal characters', async () => {
    const repo = createInMemoryPublicationsRepo()
    await repo.bulkInsertPublications([
      makePublicationInput(1, { title: '100% Coverage' }),
      makePublicationInput(2, { title: 'Deep_Learning' }),
      makePublicationInput(3, { title: 'Plain Title' }),
    ])

    const percent = await listAllSintaPublications({ query: '%' }, { repo })
    expect(percent.items.map((item) => item.id)).toEqual([1])

    const underscore = await listAllSintaPublications({ query: '_' }, { repo })
    expect(underscore.items.map((item) => item.id)).toEqual([2])
  })

  it('escapes LIKE metacharacters in the Drizzle search pattern', () => {
    expect(escapeLikePattern('100%')).toBe('100\\%')
    expect(escapeLikePattern('a_b')).toBe('a\\_b')
    expect(escapeLikePattern('back\\slash')).toBe('back\\\\slash')
    expect(escapeLikePattern('plain query')).toBe('plain query')
  })

  it('orders by author name with an id tiebreaker that is stable across pages', async () => {
    const repo = createInMemoryPublicationsRepo()
    await repo.bulkInsertPublications([
      makePublicationInput(1, { authorName: 'Zeta' }),
      makePublicationInput(2, { authorName: 'Same' }),
      makePublicationInput(3, { authorName: 'Alpha' }),
      makePublicationInput(4, { authorName: 'Same' }),
    ])

    const firstPage = await listAllSintaPublications(
      { page: 1, pageSize: 3 },
      { repo },
    )
    expect(firstPage.items.map((item) => item.authorName)).toEqual([
      'Alpha',
      'Same',
      'Same',
    ])
    expect(firstPage.items.slice(1).map((item) => item.id)).toEqual([2, 4])

    const secondPage = await listAllSintaPublications(
      { page: 2, pageSize: 3 },
      { repo },
    )
    expect(secondPage.items.map((item) => item.authorName)).toEqual(['Zeta'])
  })
})
