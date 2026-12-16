import type { SimilarityRankingLecturer } from '@/server/similarity-runs-core'
import { SimilarityPublicationRow } from './similarity-publication-row'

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
            <span className="text-sm font-medium text-primary">
              {lecturer.name}
            </span>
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
              <SimilarityPublicationRow
                key={publication.publicationId}
                publication={publication}
              />
            ))}
          </ul>
        )}
      </div>
    </li>
  )
}
