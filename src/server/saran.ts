import { createServerFn } from '@tanstack/react-start'
import { authMiddleware } from './auth'
import {
  SaranValidationError,
  createDrizzleSaranListRepository,
  createDrizzleSaranRepository,
  generateSaranForArticle,
  listSaran,
  listSaranPersonas,
  type GenerateArticleSaranResult,
  type ListSaranInput,
  type ListSaranResult,
  type SaranItemDto,
  type SaranListItem,
  type SaranSortDirection,
} from './saran-core'

export type {
  GenerateArticleSaranResult,
  ListSaranInput,
  ListSaranResult,
  SaranItemDto,
  SaranListItem,
  SaranSortDirection,
}

export const listSaranFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator((data?: ListSaranInput) => {
    if (data === undefined || data === null) {
      return {}
    }
    if (typeof data !== 'object') {
      throw new SaranValidationError('Invalid Saran query payload.')
    }
    return {
      query: data.query,
      feedId: data.feedId,
      persona: data.persona,
      from: data.from,
      to: data.to,
      sortOrder: data.sortOrder,
      page: data.page,
    }
  })
  .handler(async ({ data }) => {
    return listSaran(data, { repo: createDrizzleSaranListRepository() })
  })

export const listSaranPersonasFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .handler(async () => {
    return listSaranPersonas({ repo: createDrizzleSaranListRepository() })
  })

export const listPendingSaranArticleIdsFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .handler(async () => {
    return createDrizzleSaranRepository().listPendingArticleIds()
  })

export interface GenerateArticleSaranInput {
  articleId: number
  retry?: boolean
}

export const generateArticleSaranFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator((data: GenerateArticleSaranInput) => {
    if (!data || typeof data !== 'object') {
      throw new SaranValidationError('Invalid Saran generation payload.')
    }
    if (
      typeof data.articleId !== 'number' ||
      !Number.isInteger(data.articleId) ||
      data.articleId <= 0
    ) {
      throw new SaranValidationError('Article id must be a positive integer.')
    }
    if (data.retry !== undefined && typeof data.retry !== 'boolean') {
      throw new SaranValidationError('retry must be a boolean.')
    }
    return {
      articleId: data.articleId,
      retry: data.retry,
    }
  })
  .handler(async ({ data }) => {
    return generateSaranForArticle(data, {
      repo: createDrizzleSaranRepository(),
    })
  })
