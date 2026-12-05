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
  const parsedFeedId = filters.feedId
    ? Number.parseInt(filters.feedId, 10)
    : undefined
  return {
    ...(trimmedQuery.length > 0 ? { query: trimmedQuery } : {}),
    ...(parsedFeedId !== undefined && Number.isFinite(parsedFeedId)
      ? { feedId: parsedFeedId }
      : {}),
    ...(filters.persona ? { persona: filters.persona } : {}),
  }
}

/**
 * Builds the scoped Saran export URL with active filter query parameters.
 */
export function buildSaranPageExportUrl(
  format: 'csv' | 'jsonl',
  filters: SaranFilterState,
): string {
  const params = new URLSearchParams({ format, scope: 'saran' })
  const filterParams = buildSaranFilterParams(filters)
  for (const [key, value] of Object.entries(filterParams)) {
    if (value !== undefined) {
      params.set(key, String(value))
    }
  }
  return `/api/saran/export?${params.toString()}`
}
