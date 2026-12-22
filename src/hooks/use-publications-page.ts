import * as React from 'react'
import { showErrorToast } from '@/components/error-toast'
import { getErrorMessage } from '@/lib/error'
import { SINTA_PUBLICATIONS_PAGE_SIZE } from '@/lib/page-sizes'
import { listAllSintaPublicationsFn } from '@/server/sinta-authors'
import type { ListAllSintaPublicationsResult } from '@/server/sinta-authors-core'

export const EMPTY_PUBLICATIONS: ListAllSintaPublicationsResult = {
  items: [],
  totalCount: 0,
  page: 1,
  pageSize: SINTA_PUBLICATIONS_PAGE_SIZE,
  totalPages: 0,
}

/**
 * Manages the SINTA Publications list and server-side pagination. The page
 * number is mirrored into the URL through `onPageChange` so the view can be
 * bookmarked and restored.
 */
export function usePublicationsPage(
  initialPublications?: ListAllSintaPublicationsResult,
  onPageChange?: (page: number) => void,
) {
  const [publications, setPublications] =
    React.useState<ListAllSintaPublicationsResult>(
      initialPublications ?? EMPTY_PUBLICATIONS,
    )
  const [isLoading, setIsLoading] = React.useState(false)
  const requestSeqRef = React.useRef(0)

  // Adopt loader data when the route reloads the page (URL change, refresh).
  React.useEffect(() => {
    if (initialPublications) {
      setPublications(initialPublications)
    }
  }, [initialPublications])

  async function loadPage(page: number) {
    const requestId = ++requestSeqRef.current
    setIsLoading(true)

    try {
      const data = await listAllSintaPublicationsFn({
        data: { page, pageSize: SINTA_PUBLICATIONS_PAGE_SIZE },
      })
      if (requestId === requestSeqRef.current) {
        setPublications(data)
        onPageChange?.(page)
      }
    } catch (error) {
      if (requestId === requestSeqRef.current) {
        showErrorToast(
          getErrorMessage(error, 'Failed to load SINTA publications.'),
          { id: 'publications-load-error' },
        )
      }
    } finally {
      if (requestId === requestSeqRef.current) {
        setIsLoading(false)
      }
    }
  }

  function handlePageChange(page: number) {
    if (page === publications.page) return
    void loadPage(page)
  }

  return { publications, isLoading, handlePageChange }
}
