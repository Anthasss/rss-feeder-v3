// NOTE: Router
import { createFileRoute } from '@tanstack/react-router'

// NOTE: Components
import { PublicationsTable } from '@/components/publications/publications-table'
import { TitleLanguageToggle } from '@/components/publications/title-language-toggle'
import { PageHeader } from '@/components/page-header'
import { Card } from '@/components/ui/card'

// NOTE: Hooks
import { usePublicationsPage } from '@/hooks/use-publications-page'

// NOTE: Libraries, server functions & types
import { parsePositiveInt } from '@/lib/parse-positive-int'
import type { TitleLanguage } from '@/lib/publication-title'
import { listAllSintaPublicationsFn } from '@/server/sinta-authors'
import type { ListAllSintaPublicationsResult } from '@/server/sinta-authors-core'

export interface PublicationsSearch {
  page?: number
  titleLanguage?: Exclude<TitleLanguage, 'original'>
}

function parsePageSearchParam(value: unknown): number | undefined {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value > 0 ? value : undefined
  }
  if (typeof value === 'string') {
    return parsePositiveInt(value)
  }
  return undefined
}

function parseTitleLanguageSearchParam(
  value: unknown,
): Exclude<TitleLanguage, 'original'> | undefined {
  return value === 'indonesian' || value === 'english' ? value : undefined
}

/**
 * Normalizes the Publications page URL search params. Defaults are represented
 * by absent params: page 1 and the original title language. Invalid values are
 * dropped so stale links still open a sensible view.
 */
export function parsePublicationsSearch(
  search: Record<string, unknown>,
): PublicationsSearch {
  const result: PublicationsSearch = {}
  const page = parsePageSearchParam(search.page)
  if (page !== undefined) result.page = page
  const titleLanguage = parseTitleLanguageSearchParam(search.titleLanguage)
  if (titleLanguage !== undefined) result.titleLanguage = titleLanguage
  return result
}

export const Route = createFileRoute('/publications')({
  validateSearch: (search: Record<string, unknown>): PublicationsSearch =>
    parsePublicationsSearch(search),
  loaderDeps: ({ search }) => ({ page: search.page ?? 1 }),
  loader: async ({ deps }) => {
    const initialPublications = await listAllSintaPublicationsFn({
      data: { page: deps.page },
    })
    return { initialPublications }
  },
  component: PublicationsRouteComponent,
})

function PublicationsRouteComponent() {
  const { initialPublications } = Route.useLoaderData()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()

  return (
    <PublicationsPage
      initialPublications={initialPublications}
      titleLanguage={search.titleLanguage ?? 'original'}
      onPageChange={(page) => {
        void navigate({ search: { ...search, page: page <= 1 ? undefined : page } })
      }}
      onTitleLanguageChange={(titleLanguage) => {
        void navigate({
          search: {
            ...search,
            titleLanguage:
              titleLanguage === 'original' ? undefined : titleLanguage,
          },
        })
      }}
    />
  )
}

export interface PublicationsPageProps {
  initialPublications?: ListAllSintaPublicationsResult
  titleLanguage?: TitleLanguage
  onPageChange?: (page: number) => void
  onTitleLanguageChange?: (titleLanguage: TitleLanguage) => void
}

export function PublicationsPage({
  initialPublications,
  titleLanguage = 'original',
  onPageChange,
  onTitleLanguageChange,
}: PublicationsPageProps) {
  const { publications, isLoading, handlePageChange } = usePublicationsPage(
    initialPublications,
    onPageChange,
  )

  return (
    <div className="space-y-6">
      {/* NOTE: Page header at the top */}
      <PageHeader
        title="SINTA Publications"
        description="Browse SINTA publication records imported from the SINTA database."
        actionsClassName="items-baseline"
      >
        <span>
          {publications.totalCount} Publication
          {publications.totalCount === 1 ? '' : 's'}
        </span>
        {isLoading && (
          <span className="font-mono text-xs text-primary">Loading...</span>
        )}
      </PageHeader>

      {/* NOTE: Display controls: title language only changes how rows render */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground">Title language</span>
        <TitleLanguageToggle
          value={titleLanguage}
          onChange={(next) => onTitleLanguageChange?.(next)}
        />
      </div>

      {/* NOTE: Publications table in the main content area */}
      <Card>
        <PublicationsTable
          publications={publications}
          titleLanguage={titleLanguage}
          isLoading={isLoading}
          onPageChange={handlePageChange}
        />
      </Card>
    </div>
  )
}
