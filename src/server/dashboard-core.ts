import { asc, desc, eq, isNull, sql } from 'drizzle-orm'
import {
  articles,
  feeds,
  fetchRuns,
  generatedSaran,
  getDb,
  saran,
  similarityRuns,
  topicRuns,
  type SaranStatus,
} from '@/db'
import type { FetchRunHistoryItem } from './history-core'
import { selectFetchRunsWithFeed } from './query-helpers'

export const RECENT_FETCH_RUNS_LIMIT = 10

export type FeedLatestFetchRun = Pick<
  FetchRunHistoryItem,
  'status' | 'trigger' | 'errorMessage'
>

export interface DashboardFeedItem {
  id: number
  title: string
  url: string
  isActive: boolean
  lastFetchedAt: Date | null
  latestFetchRun?: FeedLatestFetchRun | null
}

interface DashboardMetrics {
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
    generated: number
    manual: number
  }
}

export interface LatestRunNotebook {
  id: number
  notebook: string
  notebookUrl: string
  createdAt: Date
}

export interface LatestTopicRunNotebook extends LatestRunNotebook {
  saranCount: number
}

export interface LatestSimilarityRunNotebook extends LatestRunNotebook {
  topicRunId: number
}

export interface LastUsedNotebooks {
  topic: LatestTopicRunNotebook | null
  similarity: LatestSimilarityRunNotebook | null
}

export interface DashboardData {
  metrics: DashboardMetrics
  feeds: DashboardFeedItem[]
  recentFetchRuns: FetchRunHistoryItem[]
  lastUsedNotebooks: LastUsedNotebooks
}

export interface DashboardRepository {
  getFeedCounts: () => Promise<{
    total: number
    active: number
    disabled: number
  }>
  getArticleCount: () => Promise<number>
  getArticleSaranStatusCounts: () => Promise<Record<SaranStatus, number>>
  getSaranCounts: () => Promise<{ generated: number; manual: number }>
  listFeeds: () => Promise<DashboardFeedItem[]>
  listRecentFetchRuns: (limit: number) => Promise<FetchRunHistoryItem[]>
  getLatestTopicRunNotebook: () => Promise<LatestTopicRunNotebook | null>
  getLatestSimilarityRunNotebook: () => Promise<LatestSimilarityRunNotebook | null>
}

interface DashboardDeps {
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

    async getSaranCounts() {
      const [generatedRow, manualRow] = await Promise.all([
        db
          .select({ total: sql<number>`count(*)::int` })
          .from(generatedSaran),
        db
          .select({ total: sql<number>`count(*)::int` })
          .from(saran)
          .leftJoin(generatedSaran, eq(saran.id, generatedSaran.saranId))
          .where(isNull(generatedSaran.saranId)),
      ])

      return {
        generated: Number(generatedRow[0]?.total ?? 0),
        manual: Number(manualRow[0]?.total ?? 0),
      }
    },

    async listFeeds() {
      const [feedRows, latestRunRows] = await Promise.all([
        db
          .select({
            id: feeds.id,
            title: feeds.title,
            url: feeds.url,
            isActive: feeds.isActive,
            lastFetchedAt: feeds.lastFetchedAt,
          })
          .from(feeds)
          .orderBy(asc(feeds.createdAt), asc(feeds.id)),
        db
          .selectDistinctOn([fetchRuns.feedId], {
            feedId: fetchRuns.feedId,
            status: fetchRuns.status,
            trigger: fetchRuns.trigger,
            errorMessage: fetchRuns.errorMessage,
          })
          .from(fetchRuns)
          .orderBy(
            fetchRuns.feedId,
            desc(fetchRuns.startedAt),
            desc(fetchRuns.id),
          ),
      ])

      const latestRunByFeedId = new Map<number, FeedLatestFetchRun>(
        latestRunRows.map((run) => [
          run.feedId,
          {
            status: run.status,
            trigger: run.trigger,
            errorMessage: run.errorMessage,
          },
        ]),
      )

      return feedRows.map((feed) => ({
        ...feed,
        latestFetchRun: latestRunByFeedId.get(feed.id) ?? null,
      }))
    },

    async listRecentFetchRuns(limit) {
      return selectFetchRunsWithFeed(db)
        .orderBy(desc(fetchRuns.startedAt), desc(fetchRuns.id))
        .limit(limit)
    },

    async getLatestTopicRunNotebook() {
      const [run] = await db
        .select({
          id: topicRuns.id,
          notebook: topicRuns.notebook,
          notebookUrl: topicRuns.notebookUrl,
          createdAt: topicRuns.createdAt,
          saranCount: topicRuns.saranCount,
        })
        .from(topicRuns)
        .orderBy(desc(topicRuns.createdAt), desc(topicRuns.id))
        .limit(1)
      return run ?? null
    },

    async getLatestSimilarityRunNotebook() {
      const [run] = await db
        .select({
          id: similarityRuns.id,
          notebook: similarityRuns.notebook,
          notebookUrl: similarityRuns.notebookUrl,
          createdAt: similarityRuns.createdAt,
          topicRunId: similarityRuns.topicRunId,
        })
        .from(similarityRuns)
        .orderBy(desc(similarityRuns.createdAt), desc(similarityRuns.id))
        .limit(1)
      return run ?? null
    },
  }
}

/**
 * Returns aggregated Dashboard metrics (Feed active/disabled counts and total
 * Article count), Feeds list for quick-fetch controls, recent Fetch Runs, and
 * the Notebooks recorded on the newest Topic Run and Similarity Run.
 */
export async function getDashboardData(
  deps: DashboardDeps,
): Promise<DashboardData> {
  const recentLimit = deps.recentLimit ?? RECENT_FETCH_RUNS_LIMIT

  const [
    feedCounts,
    articleCount,
    articleStatusCounts,
    saranCounts,
    feedList,
    recentFetchRuns,
    latestTopicRunNotebook,
    latestSimilarityRunNotebook,
  ] = await Promise.all([
    deps.repo.getFeedCounts(),
    deps.repo.getArticleCount(),
    deps.repo.getArticleSaranStatusCounts(),
    deps.repo.getSaranCounts(),
    deps.repo.listFeeds(),
    deps.repo.listRecentFetchRuns(recentLimit),
    deps.repo.getLatestTopicRunNotebook(),
    deps.repo.getLatestSimilarityRunNotebook(),
  ])

  return {
    metrics: {
      feeds: feedCounts,
      articles: {
        total: articleCount,
        byStatus: articleStatusCounts,
      },
      saran: saranCounts,
    },
    feeds: feedList,
    recentFetchRuns,
    lastUsedNotebooks: {
      topic: latestTopicRunNotebook,
      similarity: latestSimilarityRunNotebook,
    },
  }
}
