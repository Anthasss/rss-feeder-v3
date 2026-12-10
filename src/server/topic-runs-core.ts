import { asc, desc, eq, sql } from 'drizzle-orm'
import { getDb, topicRuns, topics } from '@/db'
import type { Topic, TopicMethod } from '@/db/schema'

export const TOPIC_RUNS_PAGE_SIZE = 25

/** Display order of the topic-modeling methods. */
export const TOPIC_METHOD_ORDER = [
  'lda',
  'lda_ga',
  'full_llm',
] as const satisfies readonly TopicMethod[]

export interface TopicRunSummary {
  id: number
  createdAt: Date
  saranCount: number
  numTopics: number
  nTopWords: number
  llmModel: string
}

type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue }

type Hyperparameters = Record<string, JsonValue>

export interface TopicRunDetail extends TopicRunSummary {
  hyperparameters: Hyperparameters
  topics: Topic[]
}

export interface ListTopicRunsInput {
  page?: number | null
}

export interface GetTopicRunInput {
  runId?: number | null
}

export interface ListTopicRunsResult {
  items: TopicRunSummary[]
  totalCount: number
  page: number
  pageSize: number
  totalPages: number
}

interface TopicRunsListParams {
  limit: number
  offset: number
}

export interface TopicRunsRepository {
  listTopicRuns: (params: TopicRunsListParams) => Promise<{
    items: TopicRunSummary[]
    totalCount: number
  }>
  getTopicRun: (runId: number) => Promise<TopicRunDetail | null>
}

interface TopicRunsDeps {
  repo: TopicRunsRepository
}

export class TopicRunsValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'TopicRunsValidationError'
  }
}

function toHyperparameters(value: unknown): Hyperparameters {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return value as Hyperparameters
  }
  return {}
}

export function createDrizzleTopicRunsRepository(
  db = getDb(),
): TopicRunsRepository {
  return {
    async listTopicRuns({ limit, offset }) {
      const [items, countRows] = await Promise.all([
        db
          .select({
            id: topicRuns.id,
            createdAt: topicRuns.createdAt,
            saranCount: topicRuns.saranCount,
            numTopics: topicRuns.numTopics,
            nTopWords: topicRuns.nTopWords,
            llmModel: topicRuns.llmModel,
          })
          .from(topicRuns)
          .orderBy(desc(topicRuns.createdAt), desc(topicRuns.id))
          .limit(limit)
          .offset(offset),
        db.select({ count: sql<number>`count(*)::int` }).from(topicRuns),
      ])

      return {
        items,
        totalCount: Number(countRows[0]?.count ?? 0),
      }
    },

    async getTopicRun(runId) {
      const [run] = await db
        .select()
        .from(topicRuns)
        .where(eq(topicRuns.id, runId))
        .limit(1)
      if (!run) {
        return null
      }

      const topicRows = await db
        .select()
        .from(topics)
        .where(eq(topics.runId, runId))
        .orderBy(asc(topics.method), asc(topics.topicIndex))

      return {
        id: run.id,
        createdAt: run.createdAt,
        saranCount: run.saranCount,
        numTopics: run.numTopics,
        nTopWords: run.nTopWords,
        llmModel: run.llmModel,
        hyperparameters: toHyperparameters(run.hyperparameters),
        topics: topicRows,
      }
    },
  }
}

function parsePage(page: number | null | undefined): number {
  const value = page ?? 1
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new TopicRunsValidationError('Page must be a positive integer.')
  }
  return value
}

function parseRunId(runId: number | null | undefined): number {
  if (typeof runId !== 'number' || !Number.isInteger(runId) || runId <= 0) {
    throw new TopicRunsValidationError('Run id must be a positive integer.')
  }
  return runId
}

/**
 * Returns one page of saved Topic Runs ordered newest-first (`createdAt`
 * descending, then `id` descending) with pagination metadata.
 */
export async function listTopicRuns(
  input: ListTopicRunsInput = {},
  deps: TopicRunsDeps,
): Promise<ListTopicRunsResult> {
  const page = parsePage(input.page)

  const { items, totalCount } = await deps.repo.listTopicRuns({
    limit: TOPIC_RUNS_PAGE_SIZE,
    offset: (page - 1) * TOPIC_RUNS_PAGE_SIZE,
  })

  return {
    items,
    totalCount,
    page,
    pageSize: TOPIC_RUNS_PAGE_SIZE,
    totalPages: Math.ceil(totalCount / TOPIC_RUNS_PAGE_SIZE),
  }
}

function topicMethodRank(method: TopicMethod): number {
  const rank = TOPIC_METHOD_ORDER.indexOf(method)
  return rank === -1 ? TOPIC_METHOD_ORDER.length : rank
}

/**
 * Orders Topics by method (`lda`, `lda_ga`, `full_llm`) and then by topic index
 * ascending, independent of the order rows come back from the repository.
 */
function sortTopicsByMethod(topicsToSort: Topic[]): Topic[] {
  return [...topicsToSort].sort((a, b) => {
    const methodDiff = topicMethodRank(a.method) - topicMethodRank(b.method)
    return methodDiff !== 0 ? methodDiff : a.topicIndex - b.topicIndex
  })
}

/**
 * Returns a Topic Run with its Topics ordered by method and topic index, or
 * `null` when the id does not exist.
 */
export async function getTopicRun(
  input: GetTopicRunInput,
  deps: TopicRunsDeps,
): Promise<TopicRunDetail | null> {
  const runId = parseRunId(input.runId)
  const detail = await deps.repo.getTopicRun(runId)
  if (!detail) {
    return null
  }
  return { ...detail, topics: sortTopicsByMethod(detail.topics) }
}
