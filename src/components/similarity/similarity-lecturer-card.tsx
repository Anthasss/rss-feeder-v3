import type { SimilarityRankingLecturer } from '@/server/similarity-runs-core'
import { SimilarityPublicationRow } from './similarity-publication-row'

interface SimilarityLecturerCardProps {
  lecturer: SimilarityRankingLecturer
}

export function SimilarityLecturerCard({
  lecturer,
}: SimilarityLecturerCardProps) {
  return (
    <li className="space-y-2 border border-border px-3 py-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-3">
          <span className="font-mono text-xs text-muted-foreground">
            #{lecturer.rank}
          </span>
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
            <SimilarityPublicationRow
              key={publication.publicationId}
              publication={publication}
            />
          ))}
        </ul>
      )}
    </li>
  )
}
