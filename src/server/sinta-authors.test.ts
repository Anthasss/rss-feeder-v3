import { describe, expect, it } from 'vitest'
import type { SintaAuthor, SintaImport, SintaImportStatus } from '@/db/schema'
import { SintaAuthorsValidationError } from './sinta-authors-core'
import { listSintaAuthors } from './sinta-authors-core'
import { importSintaAuthors } from './sinta-authors-core'
import { getLastImport } from './sinta-authors-core'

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

function createMockFile(content: string, name = 'test.csv'): File {
  return new File([content], name, { type: 'text/csv' })
}

describe('SINTA Authors server functions (core)', () => {
  describe('listSintaAuthors', () => {
    it('returns paginated authors with defaults', async () => {
      const repo = createInMemoryRepo()
      await repo.bulkInsertAuthors([
        { name: 'Author A', department: 'Dept 1', sintaId: 1001 },
        { name: 'Author B', department: 'Dept 2', sintaId: 1002 },
        { name: 'Author C', department: 'Dept 1', sintaId: 1003 },
      ])

      const result = await listSintaAuthors({}, { repo })

      expect(result.items).toHaveLength(3)
      expect(result.totalCount).toBe(3)
      expect(result.page).toBe(1)
      expect(result.pageSize).toBe(25)
      expect(result.totalPages).toBe(1)
    })

    it('respects page and pageSize', async () => {
      const repo = createInMemoryRepo()
      await repo.bulkInsertAuthors([
        { name: 'Author A', department: 'Dept 1', sintaId: 1001 },
        { name: 'Author B', department: 'Dept 2', sintaId: 1002 },
        { name: 'Author C', department: 'Dept 1', sintaId: 1003 },
        { name: 'Author D', department: 'Dept 2', sintaId: 1004 },
        { name: 'Author E', department: 'Dept 1', sintaId: 1005 },
      ])

      const result = await listSintaAuthors({ page: 2, pageSize: 2 }, { repo })

      expect(result.items).toHaveLength(2)
      expect(result.totalCount).toBe(5)
      expect(result.page).toBe(2)
      expect(result.pageSize).toBe(2)
      expect(result.totalPages).toBe(3)
      expect(result.items[0].name).toBe('Author C')
    })

    it('filters by query (case-insensitive)', async () => {
      const repo = createInMemoryRepo()
      await repo.bulkInsertAuthors([
        { name: 'John Doe', department: 'Dept 1', sintaId: 1001 },
        { name: 'Jane Smith', department: 'Dept 1', sintaId: 1002 },
        { name: 'Bob Wilson', department: 'Dept 2', sintaId: 1003 },
      ])

      const result = await listSintaAuthors({ query: 'john' }, { repo })

      expect(result.items).toHaveLength(1)
      expect(result.items[0].name).toBe('John Doe')
    })

    it('filters by department', async () => {
      const repo = createInMemoryRepo()
      await repo.bulkInsertAuthors([
        { name: 'Author A', department: 'Computer Science', sintaId: 1001 },
        { name: 'Author B', department: 'Mathematics', sintaId: 1002 },
        { name: 'Author C', department: 'Computer Science', sintaId: 1003 },
      ])

      const result = await listSintaAuthors({ department: 'Computer Science' }, { repo })

      expect(result.items).toHaveLength(2)
      expect(result.items.every((a) => a.department === 'Computer Science')).toBe(true)
    })

    it('sorts by name, department, and sinta_id', async () => {
      const repo = createInMemoryRepo()
      await repo.bulkInsertAuthors([
        { name: 'Z Author', department: 'A Dept', sintaId: 3000 },
        { name: 'A Author', department: 'Z Dept', sintaId: 1000 },
      ])

      const byName = await listSintaAuthors({ sortBy: 'name', sortOrder: 'asc' }, { repo })
      expect(byName.items[0].name).toBe('A Author')

      const byDept = await listSintaAuthors({ sortBy: 'department', sortOrder: 'asc' }, { repo })
      expect(byDept.items[0].department).toBe('A Dept')

      const bySintaId = await listSintaAuthors({ sortBy: 'sinta_id', sortOrder: 'desc' }, { repo })
      expect(bySintaId.items[0].sintaId).toBe(3000)
    })

    it('throws on invalid page', async () => {
      const repo = createInMemoryRepo()
      await expect(listSintaAuthors({ page: 0 }, { repo })).rejects.toThrow(SintaAuthorsValidationError)
      await expect(listSintaAuthors({ page: -1 }, { repo })).rejects.toThrow(SintaAuthorsValidationError)
      await expect(listSintaAuthors({ page: 1.5 }, { repo })).rejects.toThrow(SintaAuthorsValidationError)
    })

    it('throws on invalid pageSize', async () => {
      const repo = createInMemoryRepo()
      await expect(listSintaAuthors({ pageSize: 0 }, { repo })).rejects.toThrow(SintaAuthorsValidationError)
      await expect(listSintaAuthors({ pageSize: -1 }, { repo })).rejects.toThrow(SintaAuthorsValidationError)
    })

    it('defaults sortBy to name and sortOrder to asc', async () => {
      const repo = createInMemoryRepo()
      await repo.bulkInsertAuthors([
        { name: 'Z Author', department: 'A Dept', sintaId: 3000 },
        { name: 'A Author', department: 'Z Dept', sintaId: 1000 },
      ])

      const result = await listSintaAuthors({}, { repo })
      expect(result.items[0].name).toBe('A Author')
    })
  })

  describe('importSintaAuthors', () => {
    it('imports valid CSV and records import', async () => {
      const repo = createInMemoryRepo()
      const csvContent = `name,department,sinta_id
Author One,Computer Science,1001
Author Two,Mathematics,1002`
      const file = createMockFile(csvContent)

      const result = await importSintaAuthors({ file }, { repo })

      expect(result.importedCount).toBe(2)
      expect(result.importId).toBe(1)

      const lastImport = await repo.getLastImport()
      expect(lastImport).not.toBeNull()
      expect(lastImport?.rowCount).toBe(2)
      expect(lastImport?.status).toBe('success')
    })

    it('truncates existing authors before import', async () => {
      const repo = createInMemoryRepo()
      await repo.bulkInsertAuthors([
        { name: 'Old Author', department: 'Old Dept', sintaId: 9999 },
      ])

      const csvContent = `name,department,sinta_id
New Author,New Dept,1001`
      const file = createMockFile(csvContent)

      const result = await importSintaAuthors({ file }, { repo })

      expect(result.importedCount).toBe(1)

      const authors = await repo.listAuthors({
        query: '',
        department: undefined,
        sortBy: 'name',
        sortOrder: 'asc',
        limit: 10,
        offset: 0,
      })
      expect(authors.items).toHaveLength(1)
      expect(authors.items[0].name).toBe('New Author')
    })

    it('handles empty CSV (header only)', async () => {
      const repo = createInMemoryRepo()
      const csvContent = `name,department,sinta_id`
      const file = createMockFile(csvContent)

      const result = await importSintaAuthors({ file }, { repo })

      expect(result.importedCount).toBe(0)

      const lastImport = await repo.getLastImport()
      expect(lastImport?.rowCount).toBe(0)
      expect(lastImport?.status).toBe('success')
    })

    it('handles quoted fields in CSV', async () => {
      const repo = createInMemoryRepo()
      const csvContent = `name,department,sinta_id
"Doe, John","Computer Science",1001
"Smith, Jane","Mathematics",1002`
      const file = createMockFile(csvContent)

      const result = await importSintaAuthors({ file }, { repo })

      expect(result.importedCount).toBe(2)

      const authors = await repo.listAuthors({
        query: '',
        department: undefined,
        sortBy: 'name',
        sortOrder: 'asc',
        limit: 10,
        offset: 0,
      })
      expect(authors.items[0].name).toBe('Doe, John')
      expect(authors.items[1].name).toBe('Smith, Jane')
    })

    it('throws on missing required columns', async () => {
      const repo = createInMemoryRepo()
      const csvContent = `name,department
Author One,Computer Science`
      const file = createMockFile(csvContent)

      await expect(importSintaAuthors({ file }, { repo })).rejects.toThrow(SintaAuthorsValidationError)
    })

    it('throws on invalid row data', async () => {
      const repo = createInMemoryRepo()
      const csvContent = `name,department,sinta_id
Author One,Computer Science,invalid`
      const file = createMockFile(csvContent)

      await expect(importSintaAuthors({ file }, { repo })).rejects.toThrow(SintaAuthorsValidationError)
    })

    it('throws on empty file', async () => {
      const repo = createInMemoryRepo()
      const file = createMockFile('')

      await expect(importSintaAuthors({ file }, { repo })).rejects.toThrow(SintaAuthorsValidationError)
    })
  })

  describe('getLastImport', () => {
    it('returns null when no imports exist', async () => {
      const repo = createInMemoryRepo()

      const result = await getLastImport({ repo })

      expect(result).toBeNull()
    })

    it('returns the most recent import', async () => {
      const repo = createInMemoryRepo()

      await repo.createImport({ rowCount: 100, status: 'success', errorMessage: null })
      await repo.createImport({ rowCount: 50, status: 'error', errorMessage: 'Failed' })

      const result = await getLastImport({ repo })

      expect(result).not.toBeNull()
      expect(result?.rowCount).toBe(50)
      expect(result?.status).toBe('error')
      expect(result?.errorMessage).toBe('Failed')
    })

    it('returns only the latest import when multiple exist', async () => {
      const repo = createInMemoryRepo()

      await repo.createImport({ rowCount: 10, status: 'success', errorMessage: null })
      await repo.createImport({ rowCount: 20, status: 'success', errorMessage: null })
      await repo.createImport({ rowCount: 30, status: 'success', errorMessage: null })

      const result = await getLastImport({ repo })

      expect(result).not.toBeNull()
      expect(result?.rowCount).toBe(30)
    })
  })
})