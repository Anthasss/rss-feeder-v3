import { createServerFn } from '@tanstack/react-start'
import { FeedValidationError } from '@/lib/feed-errors'
import { authMiddleware } from './auth'
import {
  createDrizzleFeedRepository,
  createFeed,
  deleteFeed,
  listFeeds,
  toggleFeedActive,
  updateFeed,
  type CreateFeedInput,
  type DeleteFeedInput,
  type ToggleFeedActiveInput,
  type UpdateFeedInput,
} from './feeds-core'

function assertPositiveFeedId(id: unknown): number {
  if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0) {
    throw new FeedValidationError('Feed id must be a positive integer.')
  }
  return id
}

function assertOptionalString(
  value: unknown,
  field: string,
): string | null | undefined {
  if (value === undefined || value === null) return value
  if (typeof value !== 'string') {
    throw new FeedValidationError(`${field} must be a string.`)
  }
  return value
}

export const listFeedsFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .handler(async () => {
    return listFeeds({ repo: createDrizzleFeedRepository() })
  })

export const createFeedFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator((data: CreateFeedInput) => {
    if (!data || typeof data.url !== 'string') {
      throw new FeedValidationError('Feed URL must be a string.')
    }
    return {
      url: data.url,
      title: assertOptionalString(data.title, 'Feed title'),
      description: assertOptionalString(data.description, 'Feed description'),
    }
  })
  .handler(async ({ data }) => {
    return createFeed(data, { repo: createDrizzleFeedRepository() })
  })

export const updateFeedFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator((data: UpdateFeedInput) => {
    if (!data || typeof data.url !== 'string') {
      throw new FeedValidationError('Feed URL must be a string.')
    }
    return {
      id: assertPositiveFeedId(data.id),
      url: data.url,
      title: assertOptionalString(data.title, 'Feed title'),
      description: assertOptionalString(data.description, 'Feed description'),
    }
  })
  .handler(async ({ data }) => {
    return updateFeed(data, { repo: createDrizzleFeedRepository() })
  })

export const toggleFeedActiveFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator((data: ToggleFeedActiveInput) => {
    if (!data || typeof data !== 'object') {
      throw new FeedValidationError('Invalid toggle payload.')
    }
    if (data.isActive !== undefined && typeof data.isActive !== 'boolean') {
      throw new FeedValidationError('isActive must be a boolean.')
    }
    return {
      id: assertPositiveFeedId(data.id),
      isActive: data.isActive,
    }
  })
  .handler(async ({ data }) => {
    return toggleFeedActive(data, { repo: createDrizzleFeedRepository() })
  })

export const deleteFeedFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator((data: DeleteFeedInput) => {
    if (!data || typeof data !== 'object') {
      throw new FeedValidationError('Invalid delete payload.')
    }
    return {
      id: assertPositiveFeedId(data.id),
    }
  })
  .handler(async ({ data }) => {
    return deleteFeed(data, { repo: createDrizzleFeedRepository() })
  })
