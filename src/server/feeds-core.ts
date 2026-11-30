import { asc, eq } from 'drizzle-orm'
import { feeds, getDb, type Feed } from '@/db'
import { fetchAndParseFeed } from '@/lib/feed-fetcher'
import type { ParsedFeed } from '@/lib/feed-parser'
import { assertSafeFeedUrl } from '@/lib/ssrf'

export type FetchFeedFn = (url: string) => Promise<ParsedFeed>

export interface CreateFeedInput {
  url: string
  title?: string | null
  description?: string | null
}

export interface UpdateFeedInput {
  id: number
  url: string
  title?: string | null
  description?: string | null
}

export interface ToggleFeedActiveInput {
  id: number
  isActive?: boolean
}

export interface DeleteFeedInput {
  id: number
}

export interface FeedRepository {
  listFeeds: () => Promise<Feed[]>
  findFeedById: (id: number) => Promise<Feed | null>
  findFeedByUrl: (url: string) => Promise<Feed | null>
  createFeed: (input: {
    url: string
    title: string
    description: string | null
    siteUrl: string | null
  }) => Promise<Feed>
  updateFeed: (
    id: number,
    input: {
      url: string
      title: string
      description: string | null
      siteUrl: string | null
    },
  ) => Promise<Feed | null>
  setFeedActive: (id: number, isActive: boolean) => Promise<Feed | null>
  deleteFeed: (id: number) => Promise<boolean>
}

export interface FeedDeps {
  repo: FeedRepository
  fetchFeed?: FetchFeedFn
}

export class FeedValidationError extends Error {
  readonly status = 400

  constructor(message: string) {
    super(message)
    this.name = 'FeedValidationError'
  }
}

export class DuplicateFeedUrlError extends Error {
  readonly status = 409

  constructor(url: string) {
    super(`A Feed with URL "${url}" already exists.`)
    this.name = 'DuplicateFeedUrlError'
  }
}

export class FeedNotFoundError extends Error {
  readonly status = 404

  constructor(id: number) {
    super(`Feed ${id} was not found.`)
    this.name = 'FeedNotFoundError'
  }
}

export function createDrizzleFeedRepository(
  db = getDb(),
): FeedRepository {
  return {
    async listFeeds() {
      return db.select().from(feeds).orderBy(asc(feeds.createdAt), asc(feeds.id))
    },
    async findFeedById(id) {
      const [row] = await db.select().from(feeds).where(eq(feeds.id, id)).limit(1)
      return row ?? null
    },
    async findFeedByUrl(url) {
      const [row] = await db.select().from(feeds).where(eq(feeds.url, url)).limit(1)
      return row ?? null
    },
    async createFeed(input) {
      const [created] = await db
        .insert(feeds)
        .values({
          url: input.url,
          title: input.title,
          description: input.description,
          siteUrl: input.siteUrl,
        })
        .returning()
      return created
    },
    async updateFeed(id, input) {
      const [updated] = await db
        .update(feeds)
        .set({
          url: input.url,
          title: input.title,
          description: input.description,
          siteUrl: input.siteUrl,
        })
        .where(eq(feeds.id, id))
        .returning()
      return updated ?? null
    },
    async setFeedActive(id, isActive) {
      const [updated] = await db
        .update(feeds)
        .set({ isActive })
        .where(eq(feeds.id, id))
        .returning()
      return updated ?? null
    },
    async deleteFeed(id) {
      const deleted = await db
        .delete(feeds)
        .where(eq(feeds.id, id))
        .returning({ id: feeds.id })
      return deleted.length > 0
    },
  }
}

function normalizeOptionalText(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

/**
 * Creates a Feed after validating its URL against SSRF, checking for duplicate
 * URLs, and fetching + parsing its RSS/Atom XML immediately.
 */
export async function createFeed(
  input: CreateFeedInput,
  deps: FeedDeps,
): Promise<Feed> {
  const safeUrl = assertSafeFeedUrl(input.url)
  const normalizedUrl = safeUrl.href

  const existing = await deps.repo.findFeedByUrl(normalizedUrl)
  if (existing) {
    throw new DuplicateFeedUrlError(normalizedUrl)
  }

  const fetchFeed = deps.fetchFeed ?? ((url: string) => fetchAndParseFeed(url))
  const parsed = await fetchFeed(normalizedUrl)

  const title = normalizeOptionalText(input.title) ?? parsed.title
  const description =
    normalizeOptionalText(input.description) ?? parsed.description ?? null

  return deps.repo.createFeed({
    url: normalizedUrl,
    title,
    description,
    siteUrl: parsed.siteUrl ?? null,
  })
}

/**
 * Lists all Feeds in the workspace.
 */
export async function listFeeds(deps: Pick<FeedDeps, 'repo'>): Promise<Feed[]> {
  return deps.repo.listFeeds()
}

/**
 * Updates a Feed's title, URL, or description. Re-validates and re-fetches
 * the feed XML when the URL changes.
 */
export async function updateFeed(
  input: UpdateFeedInput,
  deps: FeedDeps,
): Promise<Feed> {
  const existing = await deps.repo.findFeedById(input.id)
  if (!existing) {
    throw new FeedNotFoundError(input.id)
  }

  const safeUrl = assertSafeFeedUrl(input.url)
  const normalizedUrl = safeUrl.href

  let title: string
  let description: string | null
  let siteUrl: string | null

  if (normalizedUrl !== existing.url) {
    const conflict = await deps.repo.findFeedByUrl(normalizedUrl)
    if (conflict && conflict.id !== existing.id) {
      throw new DuplicateFeedUrlError(normalizedUrl)
    }

    const fetchFeed = deps.fetchFeed ?? ((url: string) => fetchAndParseFeed(url))
    const parsed = await fetchFeed(normalizedUrl)

    title = normalizeOptionalText(input.title) ?? parsed.title
    description =
      input.description !== undefined
        ? (normalizeOptionalText(input.description) ?? parsed.description ?? null)
        : (parsed.description ?? existing.description)
    siteUrl = parsed.siteUrl ?? null
  } else {
    if (input.title !== undefined) {
      const trimmedTitle = normalizeOptionalText(input.title)
      if (!trimmedTitle) {
        throw new FeedValidationError('Feed title is required.')
      }
      title = trimmedTitle
    } else {
      title = existing.title
    }

    description =
      input.description !== undefined
        ? normalizeOptionalText(input.description)
        : existing.description
    siteUrl = existing.siteUrl
  }

  const updated = await deps.repo.updateFeed(existing.id, {
    url: normalizedUrl,
    title,
    description,
    siteUrl,
  })
  if (!updated) {
    throw new FeedNotFoundError(existing.id)
  }
  return updated
}

/**
 * Enables or disables a Feed for future bulk and scheduled fetches.
 */
export async function toggleFeedActive(
  input: ToggleFeedActiveInput,
  deps: Pick<FeedDeps, 'repo'>,
): Promise<Feed> {
  const existing = await deps.repo.findFeedById(input.id)
  if (!existing) {
    throw new FeedNotFoundError(input.id)
  }

  const nextActive =
    typeof input.isActive === 'boolean' ? input.isActive : !existing.isActive

  const updated = await deps.repo.setFeedActive(existing.id, nextActive)
  if (!updated) {
    throw new FeedNotFoundError(existing.id)
  }
  return updated
}

/**
 * Deletes a Feed (cascade-deleting its Articles and Fetch Runs in Postgres).
 */
export async function deleteFeed(
  input: DeleteFeedInput,
  deps: Pick<FeedDeps, 'repo'>,
): Promise<{ ok: true; id: number }> {
  const deleted = await deps.repo.deleteFeed(input.id)
  if (!deleted) {
    throw new FeedNotFoundError(input.id)
  }
  return { ok: true, id: input.id }
}
