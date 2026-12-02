import { createServerFn } from '@tanstack/react-start'
import { authMiddleware } from './auth'
import {
  SaranValidationError,
  createDrizzleSaranRepository,
  generateSaranForArticle,
  listPendingArticleIds,
  type GenerateArticleSaranResult,
  type SaranItemDto,
} from './saran-core'

export type { GenerateArticleSaranResult, SaranItemDto }

export const listPendingSaranArticleIdsFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .handler(async () => {
    return listPendingArticleIds(createDrizzleSaranRepository())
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
