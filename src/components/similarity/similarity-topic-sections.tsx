import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import type { SimilarityRunDetail } from '@/server/similarity-runs-core'
import { SimilarityLecturerCard } from './similarity-lecturer-card'

interface SimilarityTopicSectionsProps {
  run: SimilarityRunDetail
}

export function SimilarityTopicSections({ run }: SimilarityTopicSectionsProps) {
  if (run.topics.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          No topics found for this run.
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {run.topics.map((topic) => (
        <Card
          key={topic.id}
          role="region"
          aria-label={`Topic ${topic.topicIndex}`}
        >
          <CardHeader>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <CardTitle className="text-lg text-foreground">
                {topic.label}
              </CardTitle>
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <span className="font-mono">Prior: {topic.prior.toFixed(4)}</span>
                <span className="font-mono">
                  {topic.coherenceScore !== null && topic.coherenceScore !== undefined
                    ? `Coherence: ${topic.coherenceScore.toFixed(3)}`
                    : 'Coherence: —'}
                </span>
                <span className="font-mono">
                  {topic.docCount !== null && topic.docCount !== undefined
                    ? `Docs: ${topic.docCount}`
                    : 'Docs: —'}
                </span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                  Label
                </dt>
                <dd className="text-sm font-medium">{topic.label}</dd>
              </div>
              <div className="space-y-1">
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                  Interpretation
                </dt>
                <dd className="text-sm whitespace-pre-wrap">{topic.interpretation}</dd>
              </div>
            </dl>

            <section
              aria-labelledby={`topic-${topic.id}-keywords`}
              className="space-y-2 border-t border-border pt-4"
            >
              <h3
                id={`topic-${topic.id}-keywords`}
                className="text-sm font-semibold"
              >
                Keywords
              </h3>
              <div className="flex flex-wrap gap-2">
                {topic.keywords.map((keyword, index) => (
                  <span
                    key={index}
                    className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-secondary text-secondary-foreground"
                  >
                    {keyword}
                  </span>
                ))}
              </div>
            </section>
            <section
              aria-labelledby={`topic-${topic.id}-lecturers`}
              className="space-y-2 border-t border-border pt-4"
            >
              <h3
                id={`topic-${topic.id}-lecturers`}
                className="text-sm font-semibold"
              >
                Top Lecturers
              </h3>
              {topic.topLecturers.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No lecturers stored for this topic.
                </p>
              ) : (
                <ol className="space-y-2">
                  {topic.topLecturers.map((lecturer) => (
                    <SimilarityLecturerCard
                      key={lecturer.authorId}
                      lecturer={lecturer}
                    />
                  ))}
                </ol>
              )}
            </section>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}