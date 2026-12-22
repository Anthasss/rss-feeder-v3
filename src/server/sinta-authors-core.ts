import { and, asc, desc, eq, ilike, sql, type SQL } from 'drizzle-orm'
import { getDb, sintaAuthors, sintaImports, sintaPublications, sintaPublicationImports, type SintaAuthor, type SintaImport, type SintaImportStatus, type SintaPublication, type SintaPublicationImport } from '@/db'

export type { SintaImport, SintaPublication, SintaPublicationImport }

export class SintaAuthorsValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'SintaAuthorsValidationError'
  }
}

export interface SintaAuthorsRepository {
  listAuthors: (filters: SintaAuthorsListFilters) => Promise<{
    items: SintaAuthor[]
    totalCount: number
  }>
  bulkInsertAuthors: (authors: NewSintaAuthorInput[]) => Promise<number>
  truncateAuthors: () => Promise<void>
  getLastImport: () => Promise<SintaImport | null>
  createImport: (input: CreateImportInput) => Promise<SintaImport>
}

export interface SintaPublicationsRepository {
  listPublicationsByAuthorId: (filters: {
    authorId: number
    limit: number
    offset: number
  }) => Promise<{
    items: SintaPublication[]
    totalCount: number
  }>
  listPublications: (filters: {
    limit: number
    offset: number
  }) => Promise<{
    items: SintaPublication[]
    totalCount: number
  }>
  bulkInsertPublications: (
    publications: NewSintaPublicationInput[],
  ) => Promise<number>
  truncatePublications: () => Promise<void>
  createPublicationImport: (
    input: CreatePublicationImportInput,
  ) => Promise<SintaPublicationImport>
}

export function createInMemoryPublicationsRepo(): SintaPublicationsRepository {
  const publicationsStore = new Map<number, SintaPublication>()
  let nextPubId = 1
  const importsStore = new Map<number, SintaPublicationImport>()
  let nextImportId = 1
  let importTimestamp = Date.now()

  return {
    async listPublicationsByAuthorId(filters) {
      let items = [...publicationsStore.values()].filter(
        (p) => p.authorId === filters.authorId,
      )

      items.sort((a, b) => (b.year ?? 0) - (a.year ?? 0))

      const totalCount = items.length
      items = items.slice(filters.offset, filters.offset + filters.limit)

      return { items, totalCount }
    },

    async listPublications(filters) {
      const items = [...publicationsStore.values()].sort((a, b) => {
        const byAuthor = a.authorName.localeCompare(b.authorName)
        return byAuthor !== 0 ? byAuthor : a.id - b.id
      })

      const totalCount = items.length

      return {
        items: items.slice(filters.offset, filters.offset + filters.limit),
        totalCount,
      }
    },

    async bulkInsertPublications(publications) {
      for (const pub of publications) {
        const now = new Date()
        const record: SintaPublication = {
          id: nextPubId++,
          authorId: pub.authorId,
          sintaId: pub.sintaId,
          authorName: pub.authorName,
          department: pub.department ?? null,
          source: pub.source ?? null,
          title: pub.title,
          titleIndonesian: null,
          titleEnglish: null,
          year: pub.year ?? null,
          venue: pub.venue ?? null,
          cited: pub.cited ?? null,
          quartile: pub.quartile ?? null,
          url: pub.url ?? null,
          meta: pub.meta ?? null,
          page: pub.page ?? null,
          createdAt: now,
          updatedAt: now,
        }
        publicationsStore.set(record.id, record)
      }
      return publications.length
    },

    async truncatePublications() {
      publicationsStore.clear()
      nextPubId = 1
    },

    async createPublicationImport(input) {
      importTimestamp += 1
      const record: SintaPublicationImport = {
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

export interface NewSintaPublicationInput {
  authorId: number
  sintaId: number
  authorName: string
  department?: string | null
  source?: string | null
  title: string
  year?: number | null
  venue?: string | null
  cited?: string | null
  quartile?: string | null
  url?: string | null
  meta?: string | null
  page?: number | null
}

export interface CreatePublicationImportInput {
  rowCount: number
  status: SintaImportStatus
  errorMessage?: string | null
}

export interface SintaAuthorsListFilters {
  query?: string
  department?: string
  sortBy?: 'name' | 'department' | 'sinta_id'
  sortOrder?: 'asc' | 'desc'
  limit: number
  offset: number
}

export interface NewSintaAuthorInput {
  name: string
  department: string
  sintaId: number
}

export interface CreateImportInput {
  rowCount: number
  status: SintaImportStatus
  errorMessage?: string | null
}

export function createDrizzleSintaAuthorsRepository(
  db = getDb(),
): SintaAuthorsRepository {
  return {
    async listAuthors(filters) {
      const conditions: SQL[] = []

      if (filters.query) {
        const pattern = `%${filters.query}%`
        conditions.push(ilike(sintaAuthors.name, pattern))
      }
      if (filters.department) {
        conditions.push(eq(sintaAuthors.department, filters.department))
      }

      const whereClause = conditions.length > 0 ? and(...conditions) : undefined

      const sortBy = filters.sortBy ?? 'name'
      const sortOrder = filters.sortOrder ?? 'asc'

      const sortColumn = sortBy === 'department'
        ? sintaAuthors.department
        : sortBy === 'sinta_id'
          ? sintaAuthors.sintaId
          : sintaAuthors.name

      const orderBy = sortOrder === 'asc' ? asc(sortColumn) : desc(sortColumn)

      const [items, countRows] = await Promise.all([
        db
          .select()
          .from(sintaAuthors)
          .where(whereClause)
          .orderBy(orderBy)
          .limit(filters.limit)
          .offset(filters.offset),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(sintaAuthors)
          .where(whereClause),
      ])

      return {
        items,
        totalCount: Number(countRows[0]?.count ?? 0),
      }
    },

    async bulkInsertAuthors(authors) {
      if (authors.length === 0) return 0

      const now = new Date()
      const values = authors.map((a) => ({
        name: a.name,
        department: a.department,
        sintaId: a.sintaId,
        createdAt: now,
        updatedAt: now,
      }))

      await db.insert(sintaAuthors).values(values)
      return authors.length
    },

    async truncateAuthors() {
      await db.delete(sintaAuthors)
    },

    async getLastImport() {
      const [result] = await db
        .select()
        .from(sintaImports)
        .orderBy(desc(sintaImports.importedAt))
        .limit(1)
      return result ?? null
    },

    async createImport(input) {
      const [created] = await db
        .insert(sintaImports)
        .values({
          rowCount: input.rowCount,
          status: input.status,
          errorMessage: input.errorMessage ?? null,
        })
        .returning()
      return created
    },
  }
}

export function createDrizzleSintaPublicationsRepository(
  db = getDb(),
): SintaPublicationsRepository {
  return {
    async listPublicationsByAuthorId(filters) {
      const [items, countRows] = await Promise.all([
        db
          .select()
          .from(sintaPublications)
          .where(eq(sintaPublications.authorId, filters.authorId))
          .orderBy(desc(sintaPublications.year))
          .limit(filters.limit)
          .offset(filters.offset),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(sintaPublications)
          .where(eq(sintaPublications.authorId, filters.authorId)),
      ])

      return {
        items,
        totalCount: Number(countRows[0]?.count ?? 0),
      }
    },

    async listPublications(filters) {
      const [items, countRows] = await Promise.all([
        db
          .select()
          .from(sintaPublications)
          .orderBy(
            asc(sintaPublications.authorName),
            asc(sintaPublications.id),
          )
          .limit(filters.limit)
          .offset(filters.offset),
        db.select({ count: sql<number>`count(*)::int` }).from(sintaPublications),
      ])

      return {
        items,
        totalCount: Number(countRows[0]?.count ?? 0),
      }
    },

    async bulkInsertPublications(publications) {
      if (publications.length === 0) return 0

      const now = new Date()
      const values = publications.map((p) => ({
        authorId: p.authorId,
        sintaId: p.sintaId,
        authorName: p.authorName,
        department: p.department ?? null,
        source: p.source ?? null,
        title: p.title,
        year: p.year ?? null,
        venue: p.venue ?? null,
        cited: p.cited ?? null,
        quartile: p.quartile ?? null,
        url: p.url ?? null,
        meta: p.meta ?? null,
        page: p.page ?? null,
        createdAt: now,
        updatedAt: now,
      }))

      await db.insert(sintaPublications).values(values)
      return publications.length
    },

    async truncatePublications() {
      await db.delete(sintaPublications)
    },

    async createPublicationImport(input) {
      const [created] = await db
        .insert(sintaPublicationImports)
        .values({
          rowCount: input.rowCount,
          status: input.status,
          errorMessage: input.errorMessage ?? null,
        })
        .returning()
      return created
    },
  }
}

export interface ListSintaAuthorsInput {
  query?: string | null
  department?: string | null
  sortBy?: 'name' | 'department' | 'sinta_id' | null
  sortOrder?: 'asc' | 'desc' | null
  page?: number | null
  pageSize?: number | null
}

export interface ListSintaAuthorsResult {
  items: SintaAuthor[]
  totalCount: number
  page: number
  pageSize: number
  totalPages: number
}

export interface SintaAuthorsDeps {
  repo: SintaAuthorsRepository
}

export interface ImportSintaAuthorsInput {
  file: File
}

export interface ImportSintaAuthorsResult {
  importedCount: number
  importId: number
}

/**
 * Parses a CSV file and returns an array of author records.
 * Expected CSV columns: name, department, sinta_id
 */
export async function parseSintaAuthorsCsv(file: File): Promise<NewSintaAuthorInput[]> {
  const text = await file.text()

  // Simple CSV parser for the known format
  const lines = text.trim().split('\n')
  if (lines.length === 0) {
    throw new SintaAuthorsValidationError('CSV file is empty')
  }

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase())
  const nameIdx = headers.indexOf('name')
  const departmentIdx = headers.indexOf('department')
  const sintaIdIdx = headers.indexOf('sinta_id')

  if (nameIdx === -1 || departmentIdx === -1 || sintaIdIdx === -1) {
    throw new SintaAuthorsValidationError('CSV must have name, department, and sinta_id columns')
  }

  const authors: NewSintaAuthorInput[] = []
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue

    // Handle quoted fields
    const fields = parseCsvLine(line)
    if (fields.length < 3) continue

    const name = fields[nameIdx]?.trim()
    const department = fields[departmentIdx]?.trim()
    const sintaId = parseInt(fields[sintaIdIdx]?.trim() ?? '', 10)

    if (!name || !department || isNaN(sintaId)) {
      throw new SintaAuthorsValidationError(`Invalid row at line ${i + 1}: missing or invalid fields`)
    }

    authors.push({ name, department, sintaId })
  }

  return authors
}

/**
 * Simple CSV line parser that handles quoted fields.
 */
function parseCsvLine(line: string): string[] {
  const fields: string[] = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    const nextChar = line[i + 1]

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        current += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (char === ',' && !inQuotes) {
      fields.push(current)
      current = ''
    } else {
      current += char
    }
  }
  fields.push(current)

  return fields
}

/**
 * Returns paginated SINTA authors with optional search, filter, and sort.
 */
export async function listSintaAuthors(
  input: ListSintaAuthorsInput = {},
  deps: SintaAuthorsDeps,
): Promise<ListSintaAuthorsResult> {
  const { page, pageSize } = parsePageAndSize(input)

  const trimmedQuery = input.query?.trim()
  const query = trimmedQuery && trimmedQuery.length > 0 ? trimmedQuery : undefined

  const department = input.department?.trim() || undefined

  const sortBy = input.sortBy ?? 'name'
  const sortOrder = input.sortOrder ?? 'asc'

  const { items, totalCount } = await deps.repo.listAuthors({
    query,
    department,
    sortBy,
    sortOrder,
    limit: pageSize,
    offset: (page - 1) * pageSize,
  })

  return {
    items,
    totalCount,
    page,
    pageSize,
    totalPages: Math.ceil(totalCount / pageSize),
  }
}

function parsePageAndSize(input: {
  page?: number | null
  pageSize?: number | null
}): { page: number; pageSize: number } {
  const page = input.page ?? 1
  if (typeof page !== 'number' || !Number.isInteger(page) || page <= 0) {
    throw new SintaAuthorsValidationError('Page must be a positive integer.')
  }

  const pageSize = input.pageSize ?? 25
  if (typeof pageSize !== 'number' || !Number.isInteger(pageSize) || pageSize <= 0) {
    throw new SintaAuthorsValidationError('Page size must be a positive integer.')
  }

  return { page, pageSize }
}

/**
 * Imports SINTA authors from a CSV file.
 * Truncates existing data and inserts all rows from the CSV.
 * Records the import in the audit log.
 */
export async function importSintaAuthors(
  input: ImportSintaAuthorsInput,
  deps: SintaAuthorsDeps,
): Promise<ImportSintaAuthorsResult> {
  const authors = await parseSintaAuthorsCsv(input.file)

  await deps.repo.truncateAuthors()

  if (authors.length > 0) {
    await deps.repo.bulkInsertAuthors(authors)
  }

  const importRecord = await deps.repo.createImport({
    rowCount: authors.length,
    status: 'success',
    errorMessage: null,
  })

  return { importedCount: authors.length, importId: importRecord.id }
}

/**
 * Returns the most recent import record.
 */
export async function getLastImport(
  deps: Pick<SintaAuthorsDeps, 'repo'>,
): Promise<SintaImport | null> {
  return deps.repo.getLastImport()
}

export interface SintaPublicationsDeps {
  repo: SintaPublicationsRepository
}

/**
 * Parses a CSV file and returns an array of publication records.
 * Expected CSV columns: sinta_id,author,department,source,title,year,venue,cited,quartile,url,meta,page
 * Filters out publications whose sinta_id does not match an existing author in sinta_authors.
 */
export async function parseSintaPublicationsCsv(
  file: File,
  authorIdMap: Map<number, number>,
): Promise<NewSintaPublicationInput[]> {
  const text = await file.text()

  const lines = text.trim().split('\n')
  if (lines.length === 0) {
    throw new SintaAuthorsValidationError('CSV file is empty')
  }

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase())
  const sintaIdIdx = headers.indexOf('sinta_id')
  const authorIdx = headers.indexOf('author')
  const departmentIdx = headers.indexOf('department')
  const sourceIdx = headers.indexOf('source')
  const titleIdx = headers.indexOf('title')
  const yearIdx = headers.indexOf('year')
  const venueIdx = headers.indexOf('venue')
  const citedIdx = headers.indexOf('cited')
  const quartileIdx = headers.indexOf('quartile')
  const urlIdx = headers.indexOf('url')
  const metaIdx = headers.indexOf('meta')
  const pageIdx = headers.indexOf('page')

  if (sintaIdIdx === -1 || authorIdx === -1 || titleIdx === -1) {
    throw new SintaAuthorsValidationError('CSV must have sinta_id, author, and title columns')
  }

  const publications: NewSintaPublicationInput[] = []
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue

    const fields = parseCsvLine(line)
    if (fields.length < 3) continue

    const sintaId = parseInt(fields[sintaIdIdx]?.trim() ?? '', 10)
    const authorName = fields[authorIdx]?.trim()
    const department = fields[departmentIdx]?.trim()
    const source = fields[sourceIdx]?.trim()
    const title = fields[titleIdx]?.trim()
    const year = fields[yearIdx] ? parseInt(fields[yearIdx]?.trim() ?? '', 10) : undefined
    const venue = fields[venueIdx]?.trim()
    const cited = fields[citedIdx]?.trim()
    const quartile = fields[quartileIdx]?.trim()
    const url = fields[urlIdx]?.trim()
    const meta = fields[metaIdx]?.trim()
    const page = fields[pageIdx] ? parseInt(fields[pageIdx]?.trim() ?? '', 10) : undefined

    if (isNaN(sintaId) || !authorName || !title) {
      continue
    }

    // Only include publications that match an existing author
    const authorId = authorIdMap.get(sintaId)
    if (!authorId) {
      continue // Skip publications without matching author
    }

    publications.push({
      authorId,
      sintaId,
      authorName,
      department: department ?? null,
      source: source ?? null,
      title,
      year: year ?? null,
      venue: venue ?? null,
      cited: cited ?? null,
      quartile: quartile ?? null,
      url: url ?? null,
      meta: meta ?? null,
      page: page ?? null,
    })
  }

  return publications
}

/**
 * Returns paginated SINTA publications for a specific author.
 */
export async function listSintaPublications(
  input: ListSintaPublicationsInput,
  deps: SintaPublicationsDeps,
): Promise<ListSintaPublicationsResult> {
  const { authorId, page, pageSize } = parsePageAndSizePub(input)

  const { items, totalCount } = await deps.repo.listPublicationsByAuthorId({
    authorId,
    limit: pageSize,
    offset: (page - 1) * pageSize,
  })

  return {
    items,
    totalCount,
    page,
    pageSize,
    totalPages: Math.ceil(totalCount / pageSize),
  }
}

function parsePageAndSizePub(input: ListSintaPublicationsInput): { authorId: number; page: number; pageSize: number } {
  const authorId = input.authorId
  if (typeof authorId !== 'number' || !Number.isInteger(authorId) || authorId <= 0) {
    throw new SintaAuthorsValidationError('authorId must be a positive integer.')
  }

  const page = input.page ?? 1
  if (typeof page !== 'number' || !Number.isInteger(page) || page <= 0) {
    throw new SintaAuthorsValidationError('Page must be a positive integer.')
  }

  const pageSize = input.pageSize ?? 25
  if (typeof pageSize !== 'number' || !Number.isInteger(pageSize) || pageSize <= 0) {
    throw new SintaAuthorsValidationError('Page size must be a positive integer.')
  }

  return { authorId, page, pageSize }
}

export interface ListSintaPublicationsInput {
  authorId: number
  page?: number | null
  pageSize?: number | null
}

export interface ListSintaPublicationsResult {
  items: SintaPublication[]
  totalCount: number
  page: number
  pageSize: number
  totalPages: number
}

export interface ListAllSintaPublicationsInput {
  page?: number | null
  pageSize?: number | null
}

export interface ListAllSintaPublicationsResult {
  items: SintaPublication[]
  totalCount: number
  page: number
  pageSize: number
  totalPages: number
}

/**
 * Returns every SINTA publication paginated, ordered by author name.
 */
export async function listAllSintaPublications(
  input: ListAllSintaPublicationsInput,
  deps: SintaPublicationsDeps,
): Promise<ListAllSintaPublicationsResult> {
  const { page, pageSize } = parsePageAndSize(input)

  const { items, totalCount } = await deps.repo.listPublications({
    limit: pageSize,
    offset: (page - 1) * pageSize,
  })

  return {
    items,
    totalCount,
    page,
    pageSize,
    totalPages: Math.ceil(totalCount / pageSize),
  }
}

export interface ImportSintaPublicationsInput {
  file: File
}

export interface ImportSintaPublicationsResult {
  importedCount: number
  importId: number
  skippedCount: number
}

/**
 * Imports SINTA publications from a CSV file.
 * Only imports publications that match existing authors by sinta_id.
 * Truncates existing publications and inserts in batches of 1,000.
 * Records the import in the audit log.
 */
export async function importSintaPublications(
  input: ImportSintaPublicationsInput,
  deps: SintaPublicationsDeps & { authorsRepo: SintaAuthorsRepository },
): Promise<ImportSintaPublicationsResult> {
  // Build map of sinta_id -> author_id from existing authors
  const authors = await deps.authorsRepo.listAuthors({
    query: undefined,
    department: undefined,
    sortBy: 'name',
    sortOrder: 'asc',
    limit: 10000,
    offset: 0,
  })

  const authorIdMap = new Map<number, number>()
  for (const author of authors.items) {
    authorIdMap.set(author.sintaId, author.id)
  }

  const publications = await parseSintaPublicationsCsv(input.file, authorIdMap)

  await deps.repo.truncatePublications()

  let importedCount = 0
  const batchSize = 1000
  for (let i = 0; i < publications.length; i += batchSize) {
    const batch = publications.slice(i, i + batchSize)
    if (batch.length > 0) {
      await deps.repo.bulkInsertPublications(batch)
      importedCount += batch.length
    }
  }

  const skippedCount = publications.length - importedCount

  const importRecord = await deps.repo.createPublicationImport({
    rowCount: importedCount,
    status: 'success',
    errorMessage: null,
  })

  return { importedCount, importId: importRecord.id, skippedCount }
}

/**
 * Returns the most recent publication import record.
 */
export async function getLastPublicationImport(): Promise<SintaPublicationImport | null> {
  const db = getDb()
  const [result] = await db
    .select()
    .from(sintaPublicationImports)
    .orderBy(desc(sintaPublicationImports.importedAt))
    .limit(1)
  return result ?? null
}