import type { SimilaritySupportingPublication } from '@/server/similarity-runs-core'

interface SimilarityPublicationRowProps {
  publication: SimilaritySupportingPublication
}

export function SimilarityPublicationRow({
  publication,
}: SimilarityPublicationRowProps) {
  return (
    <li className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="font-mono text-muted-foreground">
          P{publication.position}
        </span>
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
          <span className="text-muted-foreground">{publication.year}</span>
        )}
      </div>
      <span className="font-mono">
        {publication.similarityScore.toFixed(4)}
      </span>
    </li>
  )
}
