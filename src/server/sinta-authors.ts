import { createServerFn } from '@tanstack/react-start'
import { authMiddleware } from './auth'
import {
  createDrizzleSintaAuthorsRepository,
  createDrizzleSintaPublicationsRepository,
  getLastImport,
  importSintaAuthors,
  listSintaAuthors,
  importSintaPublications,
  listSintaPublications,
  listAllSintaPublications,
  listSintaPublicationFilterOptions,
  getLastPublicationImport,
  SintaAuthorsValidationError,
  type ListAllSintaPublicationsInput,
  type ListSintaAuthorsInput,
  type ListSintaPublicationsInput,
} from './sinta-authors-core'

function assertPositiveInt(
  value: unknown,
  field: string,
): number | undefined {
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new SintaAuthorsValidationError(`${field} must be a positive integer.`)
  }
  return value
}

function assertOptionalString(
  value: unknown,
  field: string,
): string | null | undefined {
  if (value === undefined || value === null) return value
  if (typeof value !== 'string') {
    throw new SintaAuthorsValidationError(`${field} must be a string.`)
  }
  return value
}

function assertSortBy(value: unknown): 'name' | 'department' | 'sinta_id' | undefined {
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'string') {
    throw new SintaAuthorsValidationError('sortBy must be a string.')
  }
  if (!['name', 'department', 'sinta_id'].includes(value)) {
    throw new SintaAuthorsValidationError('sortBy must be "name", "department", or "sinta_id".')
  }
  return value as 'name' | 'department' | 'sinta_id'
}

function assertSortOrder(value: unknown): 'asc' | 'desc' | undefined {
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'string') {
    throw new SintaAuthorsValidationError('sortOrder must be a string.')
  }
  if (!['asc', 'desc'].includes(value)) {
    throw new SintaAuthorsValidationError('sortOrder must be "asc" or "desc".')
  }
  return value as 'asc' | 'desc'
}

function assertPublicationSortBy(
  value: unknown,
): 'author' | 'year' | 'department' | undefined {
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'string') {
    throw new SintaAuthorsValidationError('sortBy must be a string.')
  }
  if (!['author', 'year', 'department'].includes(value)) {
    throw new SintaAuthorsValidationError(
      'sortBy must be "author", "year", or "department".',
    )
  }
  return value as 'author' | 'year' | 'department'
}

export const listSintaAuthorsFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator((data?: ListSintaAuthorsInput) => {
    if (data === undefined || data === null) {
      return {}
    }
    if (typeof data !== 'object') {
      throw new SintaAuthorsValidationError('Invalid query payload.')
    }
    return {
      query: assertOptionalString(data.query, 'query'),
      department: assertOptionalString(data.department, 'department'),
      sortBy: assertSortBy(data.sortBy),
      sortOrder: assertSortOrder(data.sortOrder),
      page: assertPositiveInt(data.page, 'page'),
      pageSize: assertPositiveInt(data.pageSize, 'pageSize'),
    }
  })
  .handler(async ({ data }) => {
    return listSintaAuthors(data, { repo: createDrizzleSintaAuthorsRepository() })
  })

export const importSintaAuthorsFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator((data: FormData) => {
    if (!data || !(data instanceof FormData)) {
      throw new SintaAuthorsValidationError('FormData is required.')
    }
    const file = data.get('file')
    if (!(file instanceof File)) {
      throw new SintaAuthorsValidationError('A CSV file is required.')
    }
    if (file.size === 0) {
      throw new SintaAuthorsValidationError('CSV file cannot be empty.')
    }
    if (!file.name.toLowerCase().endsWith('.csv')) {
      throw new SintaAuthorsValidationError('File must be a CSV (.csv).')
    }
    return { file }
  })
  .handler(async ({ data }) => {
    return importSintaAuthors(data, { repo: createDrizzleSintaAuthorsRepository() })
  })

export const getLastImportFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .handler(async () => {
    return getLastImport({ repo: createDrizzleSintaAuthorsRepository() })
  })

function assertPositiveIntRequired(
  value: unknown,
  field: string,
): number {
  if (value === undefined || value === null) {
    throw new SintaAuthorsValidationError(`${field} is required.`)
  }
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new SintaAuthorsValidationError(`${field} must be a positive integer.`)
  }
  return value
}

export const listSintaPublicationsFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator((data?: ListSintaPublicationsInput) => {
    if (data === undefined || data === null) {
      throw new SintaAuthorsValidationError('authorId is required.')
    }
    if (typeof data !== 'object') {
      throw new SintaAuthorsValidationError('Invalid query payload.')
    }
    return {
      authorId: assertPositiveIntRequired(data.authorId, 'authorId'),
      page: assertPositiveInt(data.page, 'page'),
      pageSize: assertPositiveInt(data.pageSize, 'pageSize'),
    }
  })
  .handler(async ({ data }) => {
    return listSintaPublications(data, { repo: createDrizzleSintaPublicationsRepository() })
  })

export const listAllSintaPublicationsFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator((data?: ListAllSintaPublicationsInput) => {
    if (data === undefined || data === null) {
      return {}
    }
    if (typeof data !== 'object') {
      throw new SintaAuthorsValidationError('Invalid query payload.')
    }
    return {
      query: assertOptionalString(data.query, 'query'),
      department: assertOptionalString(data.department, 'department'),
      year: assertPositiveInt(data.year, 'year'),
      sortBy: assertPublicationSortBy(data.sortBy),
      sortOrder: assertSortOrder(data.sortOrder),
      page: assertPositiveInt(data.page, 'page'),
      pageSize: assertPositiveInt(data.pageSize, 'pageSize'),
    }
  })
  .handler(async ({ data }) => {
    return listAllSintaPublications(data, {
      repo: createDrizzleSintaPublicationsRepository(),
    })
  })

export const getSintaPublicationFilterOptionsFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .handler(async () => {
    return listSintaPublicationFilterOptions({
      repo: createDrizzleSintaPublicationsRepository(),
    })
  })

export const importSintaPublicationsFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator((data: FormData) => {
    if (!data || !(data instanceof FormData)) {
      throw new SintaAuthorsValidationError('FormData is required.')
    }
    const file = data.get('file')
    if (!(file instanceof File)) {
      throw new SintaAuthorsValidationError('A CSV file is required.')
    }
    if (file.size === 0) {
      throw new SintaAuthorsValidationError('CSV file cannot be empty.')
    }
    if (!file.name.toLowerCase().endsWith('.csv')) {
      throw new SintaAuthorsValidationError('File must be a CSV (.csv).')
    }
    return { file }
  })
  .handler(async ({ data }) => {
    return importSintaPublications(data, {
      repo: createDrizzleSintaPublicationsRepository(),
      authorsRepo: createDrizzleSintaAuthorsRepository(),
    })
  })

export const getLastPublicationImportFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .handler(async () => {
    return getLastPublicationImport()
  })