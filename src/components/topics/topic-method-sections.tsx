import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import type { Topic, TopicMethod } from '@/db/schema'
import { TOPIC_METHOD_ORDER } from '@/server/topic-runs-core'

const METHOD_LABELS: Record<TopicMethod, string> = {
  lda: 'LDA',
  lda_ga: 'LDA + GA',
  full_llm: 'Full LLM',
}

function formatCoherence(value: number | null): string {
  return value === null ? '—' : value.toFixed(3)
}

function formatDocCount(value: number | null): string {
  return value === null ? '—' : String(value)
}

export function TopicMethodSections({ topics }: { topics: Topic[] }) {
  const topicsByMethod = new Map<TopicMethod, Topic[]>(
    TOPIC_METHOD_ORDER.map((method) => [method, []]),
  )
  for (const topic of topics) {
    topicsByMethod.get(topic.method)?.push(topic)
  }

  return (
    <div className="space-y-4">
      {TOPIC_METHOD_ORDER.map((method) => {
        const methodTopics = topicsByMethod.get(method) ?? []
        const label = METHOD_LABELS[method]

        return (
          <Card key={method} role="region" aria-label={`${label} topics`}>
            <CardHeader className="border-b border-border">
              <h2 className="text-sm font-semibold leading-none tracking-tight">
                {label}
              </h2>
              <p className="text-xs text-muted-foreground">
                {methodTopics.length}{' '}
                {methodTopics.length === 1 ? 'topic' : 'topics'}
              </p>
            </CardHeader>

            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
                      <th className="px-3 py-2 font-medium">#</th>
                      <th className="px-3 py-2 font-medium">Label</th>
                      <th className="px-3 py-2 font-medium">Interpretation</th>
                      <th className="px-3 py-2 font-medium">Keywords</th>
                      <th className="px-3 py-2 font-medium">Coherence</th>
                      <th className="px-3 py-2 font-medium">Docs</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {methodTopics.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-3 py-3 text-sm text-muted-foreground"
                        >
                          No topics for this method.
                        </td>
                      </tr>
                    ) : (
                      methodTopics.map((topic) => (
                        <tr key={topic.id}>
                          <td className="px-3 py-2 font-mono text-xs">
                            {topic.topicIndex}
                          </td>
                          <td className="px-3 py-2 font-medium">
                            {topic.label}
                          </td>
                          <td className="max-w-md whitespace-pre-wrap px-3 py-2 text-muted-foreground">
                            {topic.interpretation}
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex flex-wrap gap-1">
                              {topic.keywords.map((keyword) => (
                                <Badge key={keyword} variant="outline">
                                  {keyword}
                                </Badge>
                              ))}
                            </div>
                          </td>
                          <td className="px-3 py-2 font-mono text-xs">
                            {formatCoherence(topic.coherenceScore)}
                          </td>
                          <td className="px-3 py-2 font-mono text-xs">
                            {formatDocCount(topic.docCount)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
