import { createServerFn } from '@tanstack/react-start'
import { authMiddleware } from './auth'
import {
  SimilarityRunsValidationError,
  createDrizzleSimilarityRunsRepository,
  getSimilarityRun,
  listSimilarityRuns,
  type GetSimilarityRunInput,
  type ListSimilarityRunsInput,
} from './similarity-runs-core'

export const listSimilarityRunsFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator((data?: ListSimilarityRunsInput) => {
    if (data === undefined || data === null) {
      return {}
    }
    if (typeof data !== 'object') {
      throw new SimilarityRunsValidationError('Invalid Similarity Run query payload.')
    }
    return { page: data.page }
  })
  .handler(async ({ data }) => {
    return listSimilarityRuns(data, { repo: createDrizzleSimilarityRunsRepository() })
  })

export const getSimilarityRunFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator((data?: GetSimilarityRunInput) => {
    if (data === undefined || data === null || typeof data !== 'object') {
      throw new SimilarityRunsValidationError('Invalid Similarity Run query payload.')
    }
    return { runId: data.runId }
  })
  .handler(async ({ data }) => {
    return getSimilarityRun(data, { repo: createDrizzleSimilarityRunsRepository() })
  })