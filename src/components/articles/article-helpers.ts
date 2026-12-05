import type { SaranStatus } from '@/db/schema'
import type {
  ArticleSortField,
  SaranStatusFilter,
  SortDirection,
} from '@/server/articles'

export interface ArticleFilterState {
  query: string
  feedId: string
  saranStatus: SaranStatusFilter
  from: string
  to: string
  sortBy: ArticleSortField
  sortOrder: SortDirection
}

export const DEFAULT_FILTERS: ArticleFilterState = {
  query: '',
  feedId: '',
  saranStatus: 'all',
  from: '',
  to: '',
  sortBy: 'publishedAt',
  sortOrder: 'desc',
}

export const FILTER_SELECT_CLASS =
  'h-8 rounded-none border border-input bg-background px-2.5 py-1 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50'

export function buildExcerpt(contentText: string | null, maxLength = 220): string {
  if (!contentText) return ''
  const normalized = contentText.replace(/\s+/g, ' ').trim()
  if (normalized.length <= maxLength) return normalized
  return `${normalized.slice(0, maxLength).trimEnd()}...`
}

export function buildSaranExportUrl(
  format: 'csv' | 'jsonl',
  filters: ArticleFilterState,
): string {
  const params = new URLSearchParams({ format })
  const trimmedQuery = filters.query.trim()
  if (trimmedQuery) params.set('query', trimmedQuery)
  if (filters.feedId) params.set('feedId', filters.feedId)
  if (filters.from) params.set('from', filters.from)
  if (filters.to) params.set('to', filters.to)
  if (filters.sortBy) params.set('sortBy', filters.sortBy)
  return `/api/saran/export?${params.toString()}`
}

export function getSaranBadgeVariant(
  status: SaranStatus,
): 'default' | 'secondary' | 'destructive' | 'outline' {
  switch (status) {
    case 'completed':
      return 'default'
    case 'error':
      return 'destructive'
    case 'no_problem':
      return 'outline'
    case 'pending':
    default:
      return 'secondary'
  }
}

export function getSaranBadgeClassName(status: SaranStatus): string {
  const base = 'w-24 justify-center'
  switch (status) {
    case 'completed':
      return `${base} border-transparent bg-green-600 text-white dark:bg-green-500 dark:text-stone-950`
    case 'no_problem':
      return `${base} border-transparent bg-amber-600 text-white dark:bg-amber-500 dark:text-stone-950`
    default:
      return base
  }
}
