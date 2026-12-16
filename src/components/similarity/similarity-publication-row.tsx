import type { SimilaritySupportingPublication } from '@/server/similarity-runs-core'

interface SimilarityPublicationRowProps {
  publication: SimilaritySupportingPublication
}

export function SimilarityPublicationRow({
  publication,
}: SimilarityPublicationRowProps) {
  return (
    <li className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-baseline gap-x-2 text-xs">
      <span className="font-mono text-muted-foreground">
        P{publication.position}
      </span>
      <span className="min-w-0 break-words">
        {publication.url ? (
          <a
            href={publication.url}
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2"
          >
            {publication.title}
          </a>
        ) : (
          <span>{publication.title}</span>
        )}
        {publication.year !== null && (
          <span className="ml-2 text-muted-foreground">{publication.year}</span>
        )}
      </span>
      <span className="justify-self-end text-right font-mono">
        {publication.similarityScore.toFixed(4)}
      </span>
    </li>
  )
}
