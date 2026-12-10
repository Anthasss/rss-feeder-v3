import { createServerFn } from '@tanstack/react-start'
import { authMiddleware } from './auth'
import {
  TopicRunsValidationError,
  createDrizzleTopicRunsRepository,
  getTopicRun,
  listTopicRuns,
  type GetTopicRunInput,
  type ListTopicRunsInput,
} from './topic-runs-core'

export const listTopicRunsFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator((data?: ListTopicRunsInput) => {
    if (data === undefined || data === null) {
      return {}
    }
    if (typeof data !== 'object') {
      throw new TopicRunsValidationError('Invalid Topic Run query payload.')
    }
    return { page: data.page }
  })
  .handler(async ({ data }) => {
    return listTopicRuns(data, { repo: createDrizzleTopicRunsRepository() })
  })

export const getTopicRunFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator((data?: GetTopicRunInput) => {
    if (data === undefined || data === null || typeof data !== 'object') {
      throw new TopicRunsValidationError('Invalid Topic Run query payload.')
    }
    return { runId: data.runId }
  })
  .handler(async ({ data }) => {
    return getTopicRun(data, { repo: createDrizzleTopicRunsRepository() })
  })
