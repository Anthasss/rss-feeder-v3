import { asc, desc, eq, sql } from 'drizzle-orm'
import { articles, feeds, fetchRuns, getDb, saran, type SaranStatus } from '@/db'
import type { FetchRunHistoryItem } from './history-core'

export const RECENT_FETCH_RUNS_LIMIT = 10

export interface DashboardFeedItem {
  id: number
  title: string
  url: string
  isActive: boolean
  lastFetchedAt: Date | null
}

export interface DashboardMetrics {
  feeds: {
    total: number
    active: number
    disabled: number
  }
  articles: {
    total: number
    byStatus: Record<SaranStatus, number>
  }
  saran: {
    total: number
  }
}

export interface DashboardData {
  metrics: DashboardMetrics
  feeds: DashboardFeedItem[]
  recentFetchRuns: FetchRunHistoryItem[]
}

export interface DashboardRepository {
  getFeedCounts: () => Promise<{
    total: number
    active: number
    disabled: number
  }>
  getArticleCount: () => Promise<number>
  getArticleSaranStatusCounts: () => Promise<Record<SaranStatus, number>>
  getSaranCount: () => Promise<number>
  listFeeds: () => Promise<DashboardFeedItem[]>
  listRecentFetchRuns: (limit: number) => Promise<FetchRunHistoryItem[]>
}

export interface DashboardDeps {
  repo: DashboardRepository
  recentLimit?: number
}

export function createDrizzleDashboardRepository(
  db = getDb(),
): DashboardRepository {
  return {
    async getFeedCounts() {
      const [row] = await db
        .select({
          total: sql<number>`count(*)::int`,
          active: sql<number>`count(*) filter (where ${feeds.isActive} = true)::int`,
          disabled: sql<number>`count(*) filter (where ${feeds.isActive} = false)::int`,
        })
        .from(feeds)

      return {
        total: Number(row?.total ?? 0),
        active: Number(row?.active ?? 0),
        disabled: Number(row?.disabled ?? 0),
      }
    },

    async getArticleCount() {
      const [row] = await db
        .select({ total: sql<number>`count(*)::int` })
        .from(articles)

      return Number(row?.total ?? 0)
    },

    async getArticleSaranStatusCounts() {
      const rows = await db
        .select({
          status: articles.saranStatus,
          total: sql<number>`count(*)::int`,
        })
        .from(articles)
        .groupBy(articles.saranStatus)

      const counts: Record<SaranStatus, number> = {
        pending: 0,
        completed: 0,
        no_problem: 0,
        error: 0,
      }
      for (const row of rows) {
        counts[row.status] = Number(row.total ?? 0)
      }
      return counts
    },

    async getSaranCount() {
      const [row] = await db
        .select({ total: sql<number>`count(*)::int` })
        .from(saran)

      return Number(row?.total ?? 0)
    },

    async listFeeds() {
      return db
        .select({
          id: feeds.id,
          title: feeds.title,
          url: feeds.url,
          isActive: feeds.isActive,
          lastFetchedAt: feeds.lastFetchedAt,
        })
        .from(feeds)
        .orderBy(asc(feeds.createdAt), asc(feeds.id))
    },

    async listRecentFetchRuns(limit) {
      return db
        .select({
          id: fetchRuns.id,
          feedId: fetchRuns.feedId,
          feedTitle: feeds.title,
          status: fetchRuns.status,
          trigger: fetchRuns.trigger,
          startedAt: fetchRuns.startedAt,
          finishedAt: fetchRuns.finishedAt,
          durationMs: fetchRuns.durationMs,
          addedCount: fetchRuns.addedCount,
          skippedCount: fetchRuns.skippedCount,
          errorMessage: fetchRuns.errorMessage,
        })
        .from(fetchRuns)
        .innerJoin(feeds, eq(fetchRuns.feedId, feeds.id))
        .orderBy(desc(fetchRuns.startedAt), desc(fetchRuns.id))
        .limit(limit)
    },
  }
}

/**
 * Returns aggregated Dashboard metrics (Feed active/disabled counts and total
 * Article count), Feeds list for quick-fetch controls, and recent Fetch Runs.
 */
export async function getDashboardData(
  deps: DashboardDeps,
): Promise<DashboardData> {
  const recentLimit = deps.recentLimit ?? RECENT_FETCH_RUNS_LIMIT

  const [
    feedCounts,
    articleCount,
    articleStatusCounts,
    saranCount,
    feedList,
    recentFetchRuns,
  ] = await Promise.all([
    deps.repo.getFeedCounts(),
    deps.repo.getArticleCount(),
    deps.repo.getArticleSaranStatusCounts(),
    deps.repo.getSaranCount(),
    deps.repo.listFeeds(),
    deps.repo.listRecentFetchRuns(recentLimit),
  ])

  return {
    metrics: {
      feeds: feedCounts,
      articles: {
        total: articleCount,
        byStatus: articleStatusCounts,
      },
      saran: {
        total: saranCount,
      },
    },
    feeds: feedList,
    recentFetchRuns,
  }
}
