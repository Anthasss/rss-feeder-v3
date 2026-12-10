import { createServerFn } from '@tanstack/react-start'
import { FeedValidationError } from '@/lib/feed-errors'
import { authMiddleware } from './auth'
import {
  collectFeed,
  createDrizzleCollectionRepository,
} from './collect-core'

function assertPositiveFeedId(feedId: unknown): number {
  if (typeof feedId !== 'number' || !Number.isInteger(feedId) || feedId <= 0) {
    throw new FeedValidationError('Feed id must be a positive integer.')
  }
  return feedId
}

export const collectFeedFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator((data: { feedId: number }) => {
    if (!data || typeof data !== 'object') {
      throw new FeedValidationError('Invalid collect payload.')
    }
    return {
      feedId: assertPositiveFeedId(data.feedId),
    }
  })
  .handler(async ({ data }) => {
    return collectFeed(
      { feedId: data.feedId, trigger: 'manual' },
      { repo: createDrizzleCollectionRepository() },
    )
  })
