import { createServerFn } from '@tanstack/react-start'
import { authMiddleware } from './auth'
import {
  ArticleValidationError,
  createDrizzleArticlesRepository,
  getArticleById,
  listArticles,
  type ArticleDetail,
  type ArticleListItem,
  type ArticleSortField,
  type ListArticlesInput,
  type ListArticlesResult,
  type SaranStatusFilter,
  type SortDirection,
} from './articles-core'

export type {
  ArticleDetail,
  ArticleListItem,
  ArticleSortField,
  ListArticlesInput,
  ListArticlesResult,
  SaranStatusFilter,
  SortDirection,
}

function assertPositiveInt(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new ArticleValidationError(`${field} must be a positive integer.`)
  }
  return value
}

function assertOptionalString(
  value: unknown,
  field: string,
): string | undefined {
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'string') {
    throw new ArticleValidationError(`${field} must be a string.`)
  }
  return value
}

function assertOptionalDateInput(
  value: unknown,
  field: string,
): Date | string | undefined {
  if (value === undefined || value === null) return undefined
  if (value instanceof Date || typeof value === 'string') {
    return value
  }
  throw new ArticleValidationError(`${field} must be a date or ISO string.`)
}

export const listArticlesFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator((data: ListArticlesInput | undefined) => {
    const input = data ?? {}
    if (typeof input !== 'object' || input === null) {
      throw new ArticleValidationError('Invalid article query payload.')
    }

    const feedId =
      input.feedId !== undefined
        ? assertPositiveInt(input.feedId, 'Feed id')
        : undefined
    const page =
      input.page !== undefined
        ? assertPositiveInt(input.page, 'Page')
        : undefined

    if (
      input.sortBy !== undefined &&
      input.sortBy !== 'publishedAt' &&
      input.sortBy !== 'collectedAt'
    ) {
      throw new ArticleValidationError(
        'sortBy must be "publishedAt" or "collectedAt".',
      )
    }

    if (
      input.sortOrder !== undefined &&
      input.sortOrder !== 'asc' &&
      input.sortOrder !== 'desc'
    ) {
      throw new ArticleValidationError('sortOrder must be "asc" or "desc".')
    }

    if (
      input.saranStatus !== undefined &&
      input.saranStatus !== 'all' &&
      input.saranStatus !== 'pending' &&
      input.saranStatus !== 'completed' &&
      input.saranStatus !== 'no_problem' &&
      input.saranStatus !== 'error'
    ) {
      throw new ArticleValidationError(
        'saranStatus must be "all", "pending", "completed", "no_problem", or "error".',
      )
    }

    return {
      query: assertOptionalString(input.query, 'Query'),
      feedId,
      saranStatus: input.saranStatus,
      from: assertOptionalDateInput(input.from, 'From date'),
      to: assertOptionalDateInput(input.to, 'To date'),
      sortBy: input.sortBy,
      sortOrder: input.sortOrder,
      page,
    }
  })
  .handler(async ({ data }) => {
    return listArticles(data, { repo: createDrizzleArticlesRepository() })
  })

export const getArticleFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator((data: { id: number }) => {
    if (!data || typeof data !== 'object') {
      throw new ArticleValidationError('Invalid article id payload.')
    }
    return {
      id: assertPositiveInt(data.id, 'Article id'),
    }
  })
  .handler(async ({ data }) => {
    return getArticleById(data, { repo: createDrizzleArticlesRepository() })
  })
