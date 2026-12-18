import { createServerFn } from '@tanstack/react-start'
import { authMiddleware } from './auth'
import {
  SaranValidationError,
  createDrizzleSaranDeleteRepository,
  createDrizzleSaranListRepository,
  createDrizzleSaranRepository,
  deleteManualSaran,
  generateSaranForArticle,
  listSaran,
  listSaranPersonas,
  type GenerateArticleSaranResult,
  type ListSaranInput,
  type SaranItemDto,
} from './saran-core'

export type {
  GenerateArticleSaranResult,
  SaranItemDto,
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
      scope: data.scope,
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

interface GenerateArticleSaranInput {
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

interface DeleteSaranInput {
  id: number
}

export const deleteSaranFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator((data: DeleteSaranInput) => {
    if (!data || typeof data !== 'object') {
      throw new SaranValidationError('Invalid Saran delete payload.')
    }
    if (
      typeof data.id !== 'number' ||
      !Number.isInteger(data.id) ||
      data.id <= 0
    ) {
      throw new SaranValidationError('Saran id must be a positive integer.')
    }
    return { id: data.id }
  })
  .handler(async ({ data }) => {
    return deleteManualSaran(data.id, {
      repo: createDrizzleSaranDeleteRepository(),
    })
  })
