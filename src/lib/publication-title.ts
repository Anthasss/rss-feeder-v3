import type { TitleLanguage } from '@/db/schema'

export type { TitleLanguage }

export interface PublicationTitleFields {
  title: string
  titleIndonesian: string | null
  titleEnglish: string | null
}

/**
 * Picks the title to display for a SINTA Publication in the requested Title
 * Language. Browser-safe: route and component code imports this from here,
 * never from the server-only Similarity core.
 */
export function resolvePublicationTitle(
  publication: PublicationTitleFields,
  titleLanguage: TitleLanguage,
): string {
  const preferred =
    titleLanguage === 'indonesian'
      ? publication.titleIndonesian
      : titleLanguage === 'english'
        ? publication.titleEnglish
        : publication.title
  return preferred !== null && preferred !== undefined && preferred !== ''
    ? preferred
    : publication.title
}
