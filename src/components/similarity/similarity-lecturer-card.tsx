import type { SimilarityRankingLecturer } from '@/server/similarity-runs-core'

interface SimilarityLecturerCardProps {
  lecturer: SimilarityRankingLecturer
}

export function SimilarityLecturerCard({
  lecturer,
}: SimilarityLecturerCardProps) {
  return (
    <li className="flex border border-border">
      <div className="flex w-8 shrink-0 items-center justify-center bg-primary text-primary-foreground">
        <span className="font-mono text-xs font-semibold">{lecturer.rank}</span>
      </div>
      <div className="min-w-0 flex-1 space-y-2 px-3 py-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-3">
            <span className="text-sm font-medium">{lecturer.name}</span>
            <span className="text-xs text-muted-foreground">
              {lecturer.department}
            </span>
          </div>
          <span className="font-mono text-sm">
            {lecturer.shrunkScore.toFixed(4)}
          </span>
        </div>
        {lecturer.supportingPublications.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No supporting publications stored.
          </p>
        ) : (
          <ul aria-label="Supporting publications" className="space-y-1">
            {lecturer.supportingPublications.map((publication) => (
              <li
                key={publication.publicationId}
                className="flex flex-wrap items-baseline justify-between gap-2 text-xs"
              >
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
                    <span className="text-muted-foreground">
                      {publication.year}
                    </span>
                  )}
                </div>
                <span className="font-mono">
                  {publication.similarityScore.toFixed(4)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  )
}
