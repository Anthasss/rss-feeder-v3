import { createServerFn } from '@tanstack/react-start'
import { authMiddleware } from './auth'
import {
  createDrizzleDashboardRepository,
  getDashboardData,
  type DashboardData,
  type DashboardFeedItem,
  type DashboardMetrics,
} from './dashboard-core'

export type { DashboardData, DashboardFeedItem, DashboardMetrics }

export const getDashboardDataFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .handler(async () => {
    return getDashboardData({ repo: createDrizzleDashboardRepository() })
  })
