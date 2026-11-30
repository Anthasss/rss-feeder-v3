import { createServerFn } from '@tanstack/react-start'
import { authMiddleware } from './auth'
import {
  HistoryValidationError,
  createDrizzleHistoryRepository,
  listFetchRuns,
  type FetchRunHistoryItem,
  type FetchRunStatus,
  type FetchRunTrigger,
  type ListFetchRunsInput,
  type ListFetchRunsResult,
} from './history-core'

export type {
  FetchRunHistoryItem,
  FetchRunStatus,
  FetchRunTrigger,
  ListFetchRunsInput,
  ListFetchRunsResult,
}

export const listFetchRunsFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator((data?: ListFetchRunsInput) => {
    if (data === undefined || data === null) {
      return {}
    }
    if (typeof data !== 'object') {
      throw new HistoryValidationError('Invalid history query payload.')
    }
    return {
      query: data.query,
      feedId: data.feedId,
      status: data.status,
      from: data.from,
      to: data.to,
      page: data.page,
    }
  })
  .handler(async ({ data }) => {
    return listFetchRuns(data, { repo: createDrizzleHistoryRepository() })
  })
