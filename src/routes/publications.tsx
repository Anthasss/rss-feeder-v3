// NOTE: Router
import { createFileRoute } from '@tanstack/react-router'

// NOTE: Components
import { PublicationsTable } from '@/components/publications/publications-table'
import { PageHeader } from '@/components/page-header'
import { Card } from '@/components/ui/card'

// NOTE: Hooks
import { usePublicationsPage } from '@/hooks/use-publications-page'

// NOTE: Libraries, server functions & types
import { parsePositiveInt } from '@/lib/parse-positive-int'
import { listAllSintaPublicationsFn } from '@/server/sinta-authors'
import type { ListAllSintaPublicationsResult } from '@/server/sinta-authors-core'

export interface PublicationsSearch {
  page?: number
}

/**
 * Normalizes the Publications page URL search params. Page 1 is the default,
 * so it is represented by an absent `page` param; invalid values are dropped.
 */
export function parsePublicationsSearch(
  search: Record<string, unknown>,
): PublicationsSearch {
  const raw = search.page
  if (typeof raw === 'number') {
    return Number.isInteger(raw) && raw > 0 ? { page: raw } : {}
  }
  if (typeof raw === 'string') {
    const page = parsePositiveInt(raw)
    return page === undefined ? {} : { page }
  }
  return {}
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
  const navigate = Route.useNavigate()

  return (
    <PublicationsPage
      initialPublications={initialPublications}
      onPageChange={(page) => {
        void navigate({ search: page <= 1 ? {} : { page } })
      }}
    />
  )
}

export interface PublicationsPageProps {
  initialPublications?: ListAllSintaPublicationsResult
  onPageChange?: (page: number) => void
}

export function PublicationsPage({
  initialPublications,
  onPageChange,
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

      {/* NOTE: Publications table in the main content area */}
      <Card>
        <PublicationsTable
          publications={publications}
          isLoading={isLoading}
          onPageChange={handlePageChange}
        />
      </Card>
    </div>
  )
}
