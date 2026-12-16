import { and, asc, desc, eq, sql } from 'drizzle-orm'
import {
  getDb,
  similarityRunRankingPublications,
  similarityRunRankings,
  similarityRuns,
  sintaAuthors,
  sintaPublications,
  topicRuns,
  topics,
} from '@/db'
import type { Topic, TopicMethod, TitleLanguage } from '@/db/schema'
import { SIMILARITY_RUNS_PAGE_SIZE } from '@/lib/page-sizes'

export interface SimilarityRunSummary {
  id: number
  createdAt: Date
  notebook: string
  notebookVersion: string
  notebookUrl: string
  topicRunId: number
  method: TopicMethod
  titleLanguage: TitleLanguage
  kTop: number
  configHash: string | null
  notes: string | null
}

type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue }

export interface SimilaritySupportingPublication {
  position: number
  publicationId: number
  title: string
  url: string | null
  year: number | null
  similarityScore: number
}

export interface SimilarityRankingLecturer {
  rank: number
  authorId: number
  name: string
  department: string
  shrunkScore: number
  supportingPublications: SimilaritySupportingPublication[]
}

export function resolvePublicationTitle(
  publication: {
    title: string
    titleIndonesian: string | null
    titleEnglish: string | null
  },
  titleLanguage: TitleLanguage,
): string {
  // Treat null and empty-string translations as missing, like the notebook.
  const preferred =
    titleLanguage === 'indonesian'
      ? publication.titleIndonesian
      : titleLanguage === 'english'
        ? publication.titleEnglish
        : publication.title
  return preferred !== null && preferred !== undefined && preferred !== ''
    ? preferred
    : publication.title
}

export type SimilarityTopicDetail = Topic & {
  prior: number
  topLecturers: SimilarityRankingLecturer[]
}

export interface SimilarityRunDetail extends SimilarityRunSummary {
  topicPriors: { topicId: number; prior: number }[]
  params: JsonValue
  metrics: JsonValue
  topicRunSaranCount: number
  topicRunNumTopics: number
  topics: SimilarityTopicDetail[]
}

export interface ListSimilarityRunsInput {
  page?: number | null
}

export interface GetSimilarityRunInput {
  runId?: number | null
}

export interface ListSimilarityRunsResult {
  items: SimilarityRunSummary[]
  totalCount: number
  page: number
  pageSize: number
  totalPages: number
}

interface SimilarityRunsListParams {
  limit: number
  offset: number
}

export interface SimilarityRunsRepository {
  listSimilarityRuns: (params: SimilarityRunsListParams) => Promise<{
    items: SimilarityRunSummary[]
    totalCount: number
  }>
  getSimilarityRun: (runId: number) => Promise<SimilarityRunDetail | null>
}

interface SimilarityRunsDeps {
  repo: SimilarityRunsRepository
}

export class SimilarityRunsValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'SimilarityRunsValidationError'
  }
}

function toJsonValue(value: unknown): JsonValue {
  return (value ?? null) as JsonValue
}

export function createDrizzleSimilarityRunsRepository(
  db = getDb(),
): SimilarityRunsRepository {
  return {
    async listSimilarityRuns({ limit, offset }) {
      const [items, countRows] = await Promise.all([
        db
          .select({
            id: similarityRuns.id,
            createdAt: similarityRuns.createdAt,
            notebook: similarityRuns.notebook,
            notebookVersion: similarityRuns.notebookVersion,
            notebookUrl: similarityRuns.notebookUrl,
            topicRunId: similarityRuns.topicRunId,
            method: similarityRuns.method,
            titleLanguage: similarityRuns.titleLanguage,
            kTop: similarityRuns.kTop,
            configHash: similarityRuns.configHash,
            notes: similarityRuns.notes,
          })
          .from(similarityRuns)
          .orderBy(desc(similarityRuns.createdAt), desc(similarityRuns.id))
          .limit(limit)
          .offset(offset),
        db.select({ count: sql<number>`count(*)::int` }).from(similarityRuns),
      ])

      return {
        items,
        totalCount: Number(countRows[0]?.count ?? 0),
      }
    },

    async getSimilarityRun(runId) {
      const [run] = await db
        .select()
        .from(similarityRuns)
        .where(eq(similarityRuns.id, runId))
        .limit(1)
      if (!run) {
        return null
      }

      // Get topic run counts (saran count and num topics)
      const [topicRun] = await db
        .select({
          saranCount: topicRuns.saranCount,
          numTopics: topicRuns.numTopics,
        })
        .from(topicRuns)
        .where(eq(topicRuns.id, run.topicRunId))
        .limit(1)

      // Get topics for this run's topic_run_id and method
      const topicRows = await db
        .select()
        .from(topics)
        .where(and(eq(topics.runId, run.topicRunId), eq(topics.method, run.method)))
        .orderBy(asc(topics.topicIndex))

      // Build topic priors map from run.topicPriors
      const priorsMap = new Map<number, number>()
      if (Array.isArray(run.topicPriors)) {
        for (const entry of run.topicPriors) {
          if (
            typeof entry === 'object' &&
            entry !== null &&
            'topicId' in entry &&
            'prior' in entry &&
            typeof entry.topicId === 'number' &&
            typeof entry.prior === 'number'
          ) {
            priorsMap.set(entry.topicId, entry.prior)
          }
        }
      }

      // Get top-10 lecturer rankings joined with author identity
      const rankingRows = await db
        .select({
          topicId: similarityRunRankings.topicId,
          rank: similarityRunRankings.rank,
          authorId: similarityRunRankings.authorId,
          name: sintaAuthors.name,
          department: sintaAuthors.department,
          shrunkScore: similarityRunRankings.shrunkScore,
        })
        .from(similarityRunRankings)
        .innerJoin(
          sintaAuthors,
          eq(similarityRunRankings.authorId, sintaAuthors.id),
        )
        .where(eq(similarityRunRankings.runId, runId))
        .orderBy(
          asc(similarityRunRankings.topicId),
          asc(similarityRunRankings.rank),
        )

      // Get supporting publications joined with their SINTA publication
      const publicationRows = await db
        .select({
          topicId: similarityRunRankingPublications.topicId,
          rank: similarityRunRankingPublications.rank,
          position: similarityRunRankingPublications.position,
          publicationId: similarityRunRankingPublications.publicationId,
          similarityScore: similarityRunRankingPublications.similarityScore,
          title: sintaPublications.title,
          titleIndonesian: sintaPublications.titleIndonesian,
          titleEnglish: sintaPublications.titleEnglish,
          url: sintaPublications.url,
          year: sintaPublications.year,
        })
        .from(similarityRunRankingPublications)
        .innerJoin(
          sintaPublications,
          eq(
            similarityRunRankingPublications.publicationId,
            sintaPublications.id,
          ),
        )
        .where(eq(similarityRunRankingPublications.runId, runId))
        .orderBy(
          asc(similarityRunRankingPublications.topicId),
          asc(similarityRunRankingPublications.rank),
          asc(similarityRunRankingPublications.position),
        )

      const publicationsByRanking = new Map<
        string,
        SimilaritySupportingPublication[]
      >()
      for (const row of publicationRows) {
        const key = `${row.topicId}:${row.rank}`
        const entries = publicationsByRanking.get(key) ?? []
        entries.push({
          position: row.position,
          publicationId: row.publicationId,
          title: resolvePublicationTitle(row, run.titleLanguage),
          url: row.url,
          year: row.year,
          similarityScore: row.similarityScore,
        })
        publicationsByRanking.set(key, entries)
      }

      const rankingsByTopic = new Map<number, SimilarityRankingLecturer[]>()
      for (const row of rankingRows) {
        const entries = rankingsByTopic.get(row.topicId) ?? []
        entries.push({
          rank: row.rank,
          authorId: row.authorId,
          name: row.name,
          department: row.department,
          shrunkScore: row.shrunkScore,
          supportingPublications:
            publicationsByRanking.get(`${row.topicId}:${row.rank}`) ?? [],
        })
        rankingsByTopic.set(row.topicId, entries)
      }

      // Attach prior to each topic
      const topicsWithPrior = topicRows.map((topic) => ({
        ...topic,
        prior: priorsMap.get(topic.id) ?? 0,
        topLecturers: rankingsByTopic.get(topic.id) ?? [],
      }))

      return {
        id: run.id,
        createdAt: run.createdAt,
        notebook: run.notebook,
        notebookVersion: run.notebookVersion,
        notebookUrl: run.notebookUrl,
        topicRunId: run.topicRunId,
        method: run.method,
        titleLanguage: run.titleLanguage,
        kTop: run.kTop,
        topicPriors: Array.isArray(run.topicPriors) ? run.topicPriors : [],
        params: toJsonValue(run.params),
        metrics: toJsonValue(run.metrics),
        configHash: run.configHash,
        notes: run.notes,
        topicRunSaranCount: topicRun?.saranCount ?? 0,
        topicRunNumTopics: topicRun?.numTopics ?? 0,
        topics: topicsWithPrior,
      }
    },
  }
}

function parsePage(page: number | null | undefined): number {
  const value = page ?? 1
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new SimilarityRunsValidationError('Page must be a positive integer.')
  }
  return value
}

function parseRunId(runId: number | null | undefined): number {
  if (typeof runId !== 'number' || !Number.isInteger(runId) || runId <= 0) {
    throw new SimilarityRunsValidationError('Run id must be a positive integer.')
  }
  return runId
}

/**
 * Returns one page of saved Similarity Runs ordered newest-first (`createdAt`
 * descending, then `id` descending) with pagination metadata.
 */
export async function listSimilarityRuns(
  input: ListSimilarityRunsInput = {},
  deps: SimilarityRunsDeps,
): Promise<ListSimilarityRunsResult> {
  const page = parsePage(input.page)

  const { items, totalCount } = await deps.repo.listSimilarityRuns({
    limit: SIMILARITY_RUNS_PAGE_SIZE,
    offset: (page - 1) * SIMILARITY_RUNS_PAGE_SIZE,
  })

  return {
    items,
    totalCount,
    page,
    pageSize: SIMILARITY_RUNS_PAGE_SIZE,
    totalPages: Math.ceil(totalCount / SIMILARITY_RUNS_PAGE_SIZE),
  }
}

/**
 * Returns a Similarity Run with its metadata, joined Topic Run counts, and
 * topics (with label, interpretation, and prior) ordered by topic index,
 * or `null` when the id does not exist.
 */
export async function getSimilarityRun(
  input: GetSimilarityRunInput,
  deps: SimilarityRunsDeps,
): Promise<SimilarityRunDetail | null> {
  const runId = parseRunId(input.runId)
  return deps.repo.getSimilarityRun(runId)
}