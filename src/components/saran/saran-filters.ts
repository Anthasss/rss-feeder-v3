import { parsePositiveInt } from '@/lib/parse-positive-int'
import type { ListSaranInput } from '@/server/saran-core'

export interface SaranFilterState {
  query: string
  feedId: string
  persona: string
}

export const DEFAULT_SARAN_FILTERS: SaranFilterState = {
  query: '',
  feedId: '',
  persona: '',
}

/**
 * Converts UI filter state into the server query payload shape, omitting empty fields.
 */
export function buildSaranFilterParams(
  filters: SaranFilterState,
): Omit<ListSaranInput, 'page'> {
  const trimmedQuery = filters.query.trim()
  const parsedFeedId = parsePositiveInt(filters.feedId)
  return {
    ...(trimmedQuery.length > 0 ? { query: trimmedQuery } : {}),
    ...(parsedFeedId !== undefined ? { feedId: parsedFeedId } : {}),
    ...(filters.persona ? { persona: filters.persona } : {}),
  }
}
