import { createServerFn } from '@tanstack/react-start'
import { authMiddleware } from './auth'
import {
  createDrizzleDashboardRepository,
  getDashboardData,
  type DashboardData,
  type DashboardFeedItem,
  type FeedLatestFetchRun,
} from './dashboard-core'

export type { DashboardData, DashboardFeedItem, FeedLatestFetchRun }

export const getDashboardDataFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .handler(async () => {
    return getDashboardData({ repo: createDrizzleDashboardRepository() })
  })
