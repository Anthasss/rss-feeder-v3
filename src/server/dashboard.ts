import { createServerFn } from '@tanstack/react-start'
import { authMiddleware } from './auth'
import {
  createDrizzleDashboardRepository,
  getDashboardData,
  type DashboardData,
  type DashboardFeedItem,
  type FeedLatestFetchRun,
  type LastUsedNotebooks,
  type LatestRunNotebook,
} from './dashboard-core'

export type {
  DashboardData,
  DashboardFeedItem,
  FeedLatestFetchRun,
  LastUsedNotebooks,
  LatestRunNotebook,
}

export const getDashboardDataFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .handler(async () => {
    return getDashboardData({ repo: createDrizzleDashboardRepository() })
  })
