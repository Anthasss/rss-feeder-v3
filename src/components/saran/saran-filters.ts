import { parsePositiveInt } from '@/lib/parse-positive-int'
import type { ListSaranInput, SaranScope } from '@/server/saran-core'

export interface SaranFilterState {
  query: string
  feedId: string
  persona: string
  from: string
  to: string
}

export const DEFAULT_SARAN_FILTERS: SaranFilterState = {
  query: '',
  feedId: '',
  persona: '',
  from: '',
  to: '',
}

/**
 * Converts UI filter state into the server query payload shape, omitting empty
 * fields. The manual scope only carries keyword and date-range filters.
 */
export function buildSaranFilterParams(
  filters: SaranFilterState,
  scope: SaranScope = 'generated',
): Omit<ListSaranInput, 'page' | 'scope'> {
  const trimmedQuery = filters.query.trim()
  const shared = {
    ...(trimmedQuery.length > 0 ? { query: trimmedQuery } : {}),
    ...(filters.from ? { from: filters.from } : {}),
    ...(filters.to ? { to: filters.to } : {}),
  }

  if (scope === 'manual') {
    return shared
  }

  const parsedFeedId = parsePositiveInt(filters.feedId)
  return {
    ...shared,
    ...(parsedFeedId !== undefined ? { feedId: parsedFeedId } : {}),
    ...(filters.persona ? { persona: filters.persona } : {}),
  }
}
