import * as React from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { ExternalLink } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import { formatGmt8Timestamp } from '@/lib/date-time'
import { listSaranFn } from '@/server/saran'
import { SARAN_PAGE_SIZE, type ListSaranResult } from '@/server/saran-core'

export const Route = createFileRoute('/saran')({
  loader: async () => {
    const initialSaran = await listSaranFn({ data: { page: 1 } })
    return { initialSaran }
  },
  component: SaranRouteComponent,
})

function SaranRouteComponent() {
  const { initialSaran } = Route.useLoaderData()
  return <SaranPage initialSaran={initialSaran} />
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
}

export function SaranPage({ initialSaran = EMPTY_SARAN }: SaranPageProps) {
  const [saranData, setSaranData] =
    React.useState<ListSaranResult>(initialSaran)
  const [isLoading, setIsLoading] = React.useState(false)
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const requestSeqRef = React.useRef(0)

  async function loadPage(page: number) {
    const requestId = ++requestSeqRef.current
    setIsLoading(true)
    setLoadError(null)

    try {
      const result = await listSaranFn({
        data: { page },
      })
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
        <div className="flex items-baseline gap-2.5 text-sm text-muted-foreground">
          <span>{saranData.totalCount} Saran recorded</span>
          {isLoading && (
            <span className="font-mono text-xs text-primary">Loading...</span>
          )}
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
                onClick={() => void loadPage(saranData.page - 1)}
              >
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isLoading || saranData.page >= saranData.totalPages}
                onClick={() => void loadPage(saranData.page + 1)}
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
