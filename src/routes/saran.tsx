import * as React from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Download, ExternalLink, Search, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from '@/components/ui/card'
import type { Feed } from '@/db/schema'
import { formatGmt8Timestamp } from '@/lib/date-time'
import { listFeedsFn } from '@/server/feeds'
import { listSaranFn, listSaranPersonasFn } from '@/server/saran'
import {
  SARAN_PAGE_SIZE,
  type ListSaranInput,
  type ListSaranResult,
  type SaranSortDirection,
} from '@/server/saran-core'

export const Route = createFileRoute('/saran')({
  loader: async () => {
    const [initialSaran, feeds, personas] = await Promise.all([
      listSaranFn({ data: { page: 1 } }),
      listFeedsFn(),
      listSaranPersonasFn(),
    ])
    return { initialSaran, feeds, personas }
  },
  component: SaranRouteComponent,
})

function SaranRouteComponent() {
  const { initialSaran, feeds, personas } = Route.useLoaderData()
  return (
    <SaranPage
      initialSaran={initialSaran}
      feeds={feeds}
      personas={personas}
    />
  )
}

const INPUT_CLASS =
  'h-8 rounded-none border border-input bg-background px-2.5 py-1 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50'

interface SaranFilterState {
  query: string
  feedId: string
  persona: string
  from: string
  to: string
  sortOrder: SaranSortDirection
}

const DEFAULT_FILTERS: SaranFilterState = {
  query: '',
  feedId: '',
  persona: '',
  from: '',
  to: '',
  sortOrder: 'desc',
}

function buildSaranFilterParams(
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
    ...(filters.from ? { from: filters.from } : {}),
    ...(filters.to ? { to: filters.to } : {}),
    ...(filters.sortOrder !== 'desc'
      ? { sortOrder: filters.sortOrder }
      : {}),
  }
}

function buildSaranPageExportUrl(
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
  params.set('sortOrder', filterParams.sortOrder ?? filters.sortOrder)
  return `/api/saran/export?${params.toString()}`
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message
  }
  return fallback
}

const EMPTY_SARAN: ListSaranResult = {
  items: [],
  totalCount: 0,
  page: 1,
  pageSize: SARAN_PAGE_SIZE,
  totalPages: 0,
}

export interface SaranPageProps {
  initialSaran?: ListSaranResult
  feeds?: Feed[]
  personas?: string[]
}

export function SaranPage({
  initialSaran = EMPTY_SARAN,
  feeds = [],
  personas = [],
}: SaranPageProps) {
  const [saranData, setSaranData] =
    React.useState<ListSaranResult>(initialSaran)
  const [searchInput, setSearchInput] = React.useState('')
  const [filters, setFilters] =
    React.useState<SaranFilterState>(DEFAULT_FILTERS)
  const [exportFilters, setExportFilters] =
    React.useState<SaranFilterState>(DEFAULT_FILTERS)
  const [isLoading, setIsLoading] = React.useState(false)
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const requestSeqRef = React.useRef(0)

  const hasActiveFilters =
    searchInput.trim().length > 0 ||
    filters.query.trim().length > 0 ||
    filters.feedId !== '' ||
    filters.persona !== '' ||
    filters.from !== '' ||
    filters.to !== '' ||
    filters.sortOrder !== DEFAULT_FILTERS.sortOrder

  async function loadPage(nextFilters: SaranFilterState, page: number) {
    if (
      nextFilters.from &&
      nextFilters.to &&
      nextFilters.from > nextFilters.to
    ) {
      setLoadError('From date must be on or before To date.')
      return
    }

    const requestId = ++requestSeqRef.current
    setExportFilters(nextFilters)
    setIsLoading(true)
    setLoadError(null)

    const payload: ListSaranInput = {
      ...buildSaranFilterParams(nextFilters),
      page,
    }

    try {
      const result = await listSaranFn({ data: payload })
      if (requestId === requestSeqRef.current) {
        setSaranData(result)
      }
    } catch (error) {
      if (requestId === requestSeqRef.current) {
        setLoadError(getErrorMessage(error, 'Failed to load Saran.'))
      }
    } finally {
      if (requestId === requestSeqRef.current) {
        setIsLoading(false)
      }
    }
  }

  function updateFilter<K extends keyof SaranFilterState>(
    key: K,
    value: SaranFilterState[K],
  ) {
    const nextFilters = { ...filters, [key]: value }
    setFilters(nextFilters)
    void loadPage(nextFilters, 1)
  }

  function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextFilters = { ...filters, query: searchInput.trim() }
    setFilters(nextFilters)
    void loadPage(nextFilters, 1)
  }

  function handleClearFilters() {
    setSearchInput('')
    setFilters(DEFAULT_FILTERS)
    void loadPage(DEFAULT_FILTERS, 1)
  }

  const rangeStart =
    saranData.totalCount === 0
      ? 0
      : (saranData.page - 1) * saranData.pageSize + 1
  const rangeEnd = Math.min(
    saranData.page * saranData.pageSize,
    saranData.totalCount,
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Saran</h1>
          <p className="text-sm text-muted-foreground">
            Browse generated citizen-style Saran, underlying problems, and
            verbatim quotes.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 text-sm text-muted-foreground">
          <span>{saranData.totalCount} Saran recorded</span>
          {isLoading && (
            <span className="font-mono text-xs text-primary">Loading...</span>
          )}
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="sm" asChild>
              <a
                href={buildSaranPageExportUrl('csv', exportFilters)}
                download="saran-dataset.csv"
              >
                <Download />
                Export CSV
              </a>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <a
                href={buildSaranPageExportUrl('jsonl', exportFilters)}
                download="saran-dataset.jsonl"
              >
                <Download />
                Export JSONL
              </a>
            </Button>
          </div>
        </div>
      </div>

      {loadError && (
        <div
          role="alert"
          className="border border-destructive bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {loadError}
        </div>
      )}

      <Card>
        <CardHeader className="border-b border-border">
          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-wrap items-center gap-2"
          >
            <div className="flex min-w-[200px] flex-1 items-center gap-1.5">
              <input
                id="saran-search"
                type="search"
                aria-label="Search Saran"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search masalah, saran, or kutipan..."
                className={`${INPUT_CLASS} w-full`}
              />
              <Button type="submit" size="sm" disabled={isLoading}>
                <Search />
                Search
              </Button>
            </div>

            <select
              id="saran-feed-filter"
              aria-label="Feed"
              value={filters.feedId}
              onChange={(e) => updateFilter('feedId', e.target.value)}
              className={`${INPUT_CLASS} w-auto max-w-[160px]`}
            >
              <option value="">All Feeds</option>
              {feeds.map((feed) => (
                <option key={feed.id} value={String(feed.id)}>
                  {feed.title}
                </option>
              ))}
            </select>

            <select
              id="saran-persona-filter"
              aria-label="Persona"
              value={filters.persona}
              onChange={(e) => updateFilter('persona', e.target.value)}
              className={`${INPUT_CLASS} w-auto max-w-[180px]`}
            >
              <option value="">All Personas</option>
              {personas.map((persona) => (
                <option key={persona} value={persona}>
                  {persona}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground">From</span>
              <input
                id="saran-from-filter"
                type="date"
                aria-label="From Date"
                value={filters.from}
                onChange={(e) => updateFilter('from', e.target.value)}
                className={`${INPUT_CLASS} w-auto`}
              />
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground">To</span>
              <input
                id="saran-to-filter"
                type="date"
                aria-label="To Date"
                value={filters.to}
                onChange={(e) => updateFilter('to', e.target.value)}
                className={`${INPUT_CLASS} w-auto`}
              />
            </div>

            <select
              id="saran-sort-order"
              aria-label="Sort Order"
              value={filters.sortOrder}
              onChange={(e) =>
                updateFilter('sortOrder', e.target.value as SaranSortDirection)
              }
              className={`${INPUT_CLASS} w-auto`}
            >
              <option value="desc">Newest first</option>
              <option value="asc">Oldest first</option>
            </select>

            {hasActiveFilters && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleClearFilters}
                disabled={isLoading}
              >
                <X />
                Clear filters
              </Button>
            )}
          </form>
        </CardHeader>
        <CardContent className="p-0">
          {saranData.items.length === 0 ? (
            <div className="p-6 text-sm text-muted-foreground">
              No Saran records found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-3 font-medium">Feed</th>
                    <th className="px-4 py-3 font-medium">Article</th>
                    <th className="px-4 py-3 font-medium">Persona</th>
                    <th className="px-4 py-3 font-medium">Masalah</th>
                    <th className="px-4 py-3 font-medium">Saran</th>
                    <th className="px-4 py-3 font-medium">Bukti Kutipan</th>
                    <th className="px-4 py-3 font-medium">Created</th>
                  </tr>
                </thead>
                <tbody>
                  {saranData.items.map((item) => (
                    <tr
                      key={item.id}
                      className="border-b border-border align-top last:border-b-0 hover:bg-muted/30"
                    >
                      <td className="px-4 py-3 font-medium text-foreground">
                        {item.feedTitle}
                      </td>
                      <td className="min-w-[12rem] px-4 py-3 text-foreground">
                        {item.articleUrl ? (
                          <a
                            href={item.articleUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-start gap-1 text-primary underline-offset-4 hover:underline"
                          >
                            <span>{item.articleTitle}</span>
                            <ExternalLink
                              className="mt-0.5 h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                          </a>
                        ) : (
                          <span>{item.articleTitle}</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className="whitespace-normal">
                          {item.persona}
                        </Badge>
                      </td>
                      <td className="min-w-[14rem] whitespace-normal break-words px-4 py-3 text-foreground">
                        {item.masalah}
                      </td>
                      <td className="min-w-[16rem] whitespace-normal break-words px-4 py-3 text-foreground">
                        {item.saran}
                      </td>
                      <td className="min-w-[14rem] whitespace-normal break-words px-4 py-3 text-muted-foreground italic">
                        {item.buktiKutipan}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-muted-foreground">
                        {formatGmt8Timestamp(item.createdAt, '—')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
        {saranData.totalPages > 0 && (
          <CardFooter className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
            <div className="text-xs text-muted-foreground">
              Showing {rangeStart}–{rangeEnd} of {saranData.totalCount} · Page{' '}
              {saranData.page} of {saranData.totalPages}
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isLoading || saranData.page <= 1}
                onClick={() => void loadPage(filters, saranData.page - 1)}
              >
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isLoading || saranData.page >= saranData.totalPages}
                onClick={() => void loadPage(filters, saranData.page + 1)}
              >
                Next
              </Button>
            </div>
          </CardFooter>
        )}
      </Card>
    </div>
  )
}
